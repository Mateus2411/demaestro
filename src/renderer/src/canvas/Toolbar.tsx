import { useState } from 'react'
import { useWorkspace } from '../store'
import NewTerminalDialog from './NewTerminalDialog'
import {
  DEFAULT_TERMINAL_W,
  DEFAULT_TERMINAL_H,
  DEFAULT_NOTE_W,
  DEFAULT_NOTE_H,
  DEFAULT_PORTAL_W,
  DEFAULT_PORTAL_H
} from '@shared/types'
import type { CanvasNode, PresetId } from '@shared/types'
import { cryptoRandomId } from '@shared/workspace'

interface TerminalOptions { title?: string; preset?: PresetId; cwd?: string | null }

export function Toolbar() {
  const nodes = useWorkspace((s) => s.workspace.nodes)
  const connectFrom = useWorkspace((s) => s.connectFrom)
  const selectedId = useWorkspace((s) => s.selectedId)
  const [dialogOpen, setDialogOpen] = useState(false)

  function nextTitle(prefix: string, type: CanvasNode['type']) {
    const count = nodes.filter((n) => n.type === type).length
    return `${prefix} ${count + 1}`
  }

  function createNode(type: CanvasNode['type'], opts: TerminalOptions = {}) {
    const store = useWorkspace.getState()
    const viewport = store.workspace.viewport
    let w = DEFAULT_TERMINAL_W
    let h = DEFAULT_TERMINAL_H
    let title = opts.title ?? nextTitle('Terminal', 'terminal')
    if (type === 'note') { w = DEFAULT_NOTE_W; h = DEFAULT_NOTE_H; title = nextTitle('Note', 'note') }
    if (type === 'portal') { w = DEFAULT_PORTAL_W; h = DEFAULT_PORTAL_H; title = nextTitle('Portal', 'portal') }
    const id = cryptoRandomId()
    const x = (window.innerWidth / 2 - viewport.x) / viewport.zoom - w / 2
    const y = (window.innerHeight / 2 - viewport.y) / viewport.zoom - h / 2
    const z = store.workspace.nodes.length + 1
    const frame = { x, y, w, h }
    if (type === 'terminal') {
      store.addNode({ id, type: 'terminal', title, frame, z, preset: opts.preset ?? 'shell', cwd: opts.cwd ?? null, status: 'starting' })
    } else if (type === 'note') {
      store.addNode({ id, type: 'note', title, frame, z, content: '', stack: null, mode: 'edit' })
    } else {
      store.addNode({ id, type: 'portal', title, frame, z, url: 'https://example.com' })
    }
  }

  function toggleConnect() {
    const store = useWorkspace.getState()
    if (store.connectFrom) store.setConnectFrom(null)
    else store.setConnectFrom(store.selectedId ?? store.workspace.nodes[0]?.id ?? null)
  }

  return (
    <div className="toolbar">
      <button className="toolbar-btn" onClick={() => setDialogOpen(true)}>Terminal</button>
      <button className="toolbar-btn" onClick={() => createNode('note')}>Nota</button>
      <button className="toolbar-btn" onClick={() => createNode('portal')}>Portal</button>
      <div className="toolbar-divider" />
      <button className={`toolbar-btn${connectFrom ? ' active' : ''}`} onClick={toggleConnect}>
        Conectar
      </button>
      <NewTerminalDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreate={(o) => createNode('terminal', { title: o.title, preset: o.preset, cwd: o.cwd })}
      />
    </div>
  )
}