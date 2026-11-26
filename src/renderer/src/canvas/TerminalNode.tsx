import { useEffect, useRef } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebglAddon } from '@xterm/addon-webgl'
import '@xterm/xterm/css/xterm.css'
import { api } from '../api'
import { NodeShell } from './NodeShell'
import type { TerminalNode as TNode } from '@shared/types'

export function TerminalNode({ node }: { node: TNode | any }) {
  const n = node as TNode
  const containerRef = useRef<HTMLDivElement | null>(null)
  const termRef = useRef<Terminal | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const id = n.id

    const term = new Terminal({ cursorBlink: true, fontSize: 13, theme: { background: '#0f172a' } })
    const fit = new FitAddon()
    term.loadAddon(fit)
    try {
      const webgl = new WebglAddon()
      term.loadAddon(webgl)
    } catch {
      /* fallback without webgl */
    }
    term.open(container)
    fit.fit()
    termRef.current = term

    const cols = term.cols || 80
    const rows = term.rows || 24

    void api.ptyCreate({ id, preset: n.preset, cwd: n.cwd ?? null, cols, rows })

    const dataDisposable = term.onData((data) => {
      void api.ptyWrite(id, data)
    })

    const handleDom = (e: Event) => {
      term.write((e as CustomEvent).detail as string)
    }
    const handleWin = (e: Event) => {
      term.write((e as CustomEvent).detail as string)
    }
    container.addEventListener('demaestro-data', handleDom)
    window.addEventListener('demaestro-data:' + id, handleWin)

    const resizeObserver = new ResizeObserver(() => {
      try {
        fit.fit()
        void api.ptyResize(id, term.cols, term.rows)
      } catch {
        /* ignore */
      }
    })
    resizeObserver.observe(container)

    return () => {
      dataDisposable.dispose()
      container.removeEventListener('demaestro-data', handleDom)
      window.removeEventListener('demaestro-data:' + id, handleWin)
      resizeObserver.disconnect()
      term.dispose()
      termRef.current = null
      void api.ptyKill(id)
    }
  }, [n.id])

  return (
    <NodeShell node={node}>
      <div
        id={'terminal-' + n.id}
        ref={containerRef}
        style={{ width: '100%', height: '100%', padding: 4, boxSizing: 'border-box' }}
      />
    </NodeShell>
  )
}

export default TerminalNode