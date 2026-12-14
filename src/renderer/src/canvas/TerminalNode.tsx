import { useEffect, useRef, useState } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebglAddon } from '@xterm/addon-webgl'
import '@xterm/xterm/css/xterm.css'
import { api } from '../api'
import { useWorkspace } from '../store'
import { NodeShell } from './NodeShell'
import { Icon } from './Icons'
import { terminalOptionsFor } from './terminalTheme'
import { useSettings } from '../settings'
import type { Terminal as XtermTerminal } from '@xterm/xterm'
import type { FitAddon as XtermFitAddon } from '@xterm/addon-fit'
import { PRESETS } from '@shared/types'
import type { TerminalNode as TNode } from '@shared/types'

export function TerminalNode({ node }: { node: TNode | any }) {
  const n = node as TNode
  const containerRef = useRef<HTMLDivElement | null>(null)
  const termRef = useRef<XtermTerminal | null>(null)
  const fitRef = useRef<XtermFitAddon | null>(null)
  const fontSize = useSettings((s) => s.settings.terminalFontSize)
  const accent = useSettings((s) => s.settings.accent)
  const startupNodeIds = useWorkspace((s) => s.startupNodeIds)
  const [started, setStarted] = useState(() => useWorkspace.getState().startupNodeIds.includes(n.id))
  const shouldStart = started || startupNodeIds.includes(n.id)

  useEffect(() => {
    const onStart = (event: Event) => {
      if ((event as CustomEvent<{ id?: string }>).detail?.id === n.id) setStarted(true)
    }
    window.addEventListener('demaestro:start-terminal', onStart)
    return () => window.removeEventListener('demaestro:start-terminal', onStart)
  }, [n.id])

  useEffect(() => {
    const container = containerRef.current
    if (!container || !shouldStart) return
    const id = n.id

    const term = new Terminal(terminalOptionsFor(
      useSettings.getState().settings.terminalFontSize,
      useSettings.getState().settings.accent
    ))
    const fit = new FitAddon()
    termRef.current = term
    fitRef.current = fit
    term.loadAddon(fit)
    let webgl: WebglAddon | null = null
    try {
      webgl = new WebglAddon()
      term.loadAddon(webgl)
    } catch {
      /* fallback without webgl */
    }
    const viewportObserver = new IntersectionObserver((entries) => {
      const inside = entries.some((entry) => entry.isIntersecting)
      if (!inside && webgl) {
        try { webgl.dispose() } catch { /* ignore */ }
        webgl = null
      }
    }, { rootMargin: '200px' })
    viewportObserver.observe(container)
    term.open(container)
    fit.fit()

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
    const handleEdit = () => {
      if (useWorkspace.getState().selectedId === id) term.focus()
    }
    container.addEventListener('demaestro-data', handleDom)
    window.addEventListener('demaestro-data:' + id, handleWin)
    window.addEventListener('demaestro:edit-node', handleEdit)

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
      window.removeEventListener('demaestro:edit-node', handleEdit)
      resizeObserver.disconnect()
      viewportObserver.disconnect()
      if (webgl) { try { webgl.dispose() } catch { /* ignore */ } }
      termRef.current = null
      fitRef.current = null
      term.dispose()
      void api.ptyKill(id)
    }
  }, [n.id, shouldStart])

  useEffect(() => {
    if (!termRef.current) return
    termRef.current.options.fontSize = fontSize
    try { fitRef.current?.fit() } catch { /* ignore */ }
  }, [fontSize])

  useEffect(() => {
    if (!termRef.current) return
    const current = termRef.current.options.theme
    termRef.current.options.theme = { ...current, cursor: accent }
  }, [accent])

  return (
    <NodeShell node={node}>
      <div id={'terminal-' + n.id} ref={containerRef} className="terminal-body" />
      {!shouldStart && (
        <div className="terminal-idle">
          <span className="terminal-idle-mark" aria-hidden="true">
            <Icon name="terminal" size={18} />
          </span>
          <p className="terminal-idle-title">Terminal pausado</p>
          <p className="terminal-idle-hint">
            {PRESETS[n.preset]?.label ?? n.preset} pronto para iniciar
          </p>
          <button
            type="button"
            className="terminal-start"
            onClick={() => window.dispatchEvent(new CustomEvent('demaestro:start-terminal', { detail: { id: n.id } }))}
          >Iniciar terminal</button>
        </div>
      )}
      <div className="terminal-footer">
        <Icon name="folder" size={11} />
        <span>{PRESETS[n.preset]?.label ?? n.preset} · {n.cwd ?? '~'}</span>
      </div>
    </NodeShell>
  )
}

export default TerminalNode
