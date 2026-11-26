import { useState } from 'react'
import { useWorkspace } from '../store'
import NewTerminalDialog from './NewTerminalDialog'
import { Icon } from './Icons'
import { createCanvasNode, duplicateNode } from './createNode'
import type { CreateNodeOptions } from './createNode'
import type { CanvasNode, PresetId } from '@shared/types'

interface TerminalOptions {
  title?: string
  preset?: PresetId
  cwd?: string | null
}

export function selectToolState(connectFrom: string | null) {
  return { active: connectFrom === null, pressed: connectFrom === null }
}

export function Toolbar() {
  const connectFrom = useWorkspace((s) => s.connectFrom)
  const selectedId = useWorkspace((s) => s.selectedId)
  const selectState = selectToolState(connectFrom)
  const [dialogOpen, setDialogOpen] = useState(false)

  function createNode(type: CanvasNode['type'], opts: CreateNodeOptions = {}) {
    const store = useWorkspace.getState()
    const node = createCanvasNode(type, store.workspace.nodes, store.workspace.viewport, opts)
    store.addNode(node)
    store.select(node.id)
  }

  function toggleConnect() {
    const store = useWorkspace.getState()
    if (store.connectFrom) store.setConnectFrom(null)
    else store.setConnectFrom(store.selectedId ?? store.workspace.nodes[0]?.id ?? null)
  }

  function duplicateSelected() {
    const store = useWorkspace.getState()
    if (!store.selectedId) return
    const current = store.workspace.nodes.find((n) => n.id === store.selectedId)
    if (!current) return
    const copy = duplicateNode(current, store.workspace.nodes)
    store.addNode(copy)
    store.select(copy.id)
  }

  function deleteSelected() {
    const store = useWorkspace.getState()
    const selectedId = store.selectedId
    if (!selectedId) return
    store.removeNode(selectedId)
    store.select(null)
    if (store.connectFrom === selectedId) store.setConnectFrom(null)
  }

  function resetView() {
    useWorkspace.getState().setViewport({ x: 0, y: 0, zoom: 1 })
  }

  return (
    <div className="toolbar" role="toolbar" aria-label="Ferramentas do canvas">
      <button
        className={`toolbar-icon${selectState.active ? ' active' : ''}`}
        type="button"
        onClick={() => useWorkspace.getState().setConnectFrom(null)}
        title="Selecionar"
        data-tip="Selecionar"
        aria-label="Selecionar"
        aria-pressed={selectState.pressed}
      >
        <Icon name="cursor" />
      </button>
      <button className="toolbar-icon" type="button" onClick={() => setDialogOpen(true)} title="Terminal (Ctrl+N)" data-tip="Terminal" aria-label="Criar terminal">
        <Icon name="terminal" />
      </button>
      <button className="toolbar-icon" type="button" onClick={() => createNode('note')} title="Nova nota" data-tip="Nota" aria-label="Criar nota">
        <Icon name="note" />
      </button>
      <button className="toolbar-icon" type="button" onClick={() => createNode('portal')} title="Novo portal" data-tip="Portal" aria-label="Criar portal">
        <Icon name="portal" />
      </button>
      <div className="toolbar-divider" />
      <button
        className={`toolbar-icon${connectFrom ? ' active' : ''}`}
        type="button"
        onClick={toggleConnect}
        title="Conectar nós"
        data-tip="Conectar"
        aria-label="Conectar nós"
        aria-pressed={Boolean(connectFrom)}
      >
        <Icon name="link" />
      </button>
      <div className="toolbar-divider" />
      <button className="toolbar-icon" type="button" onClick={duplicateSelected} disabled={!selectedId} title="Duplicar selecionado" data-tip="Duplicar" aria-label="Duplicar selecionado">
        <Icon name="copy" />
      </button>
      <button className="toolbar-icon" type="button" onClick={deleteSelected} disabled={!selectedId} title="Excluir selecionado" data-tip="Excluir" aria-label="Excluir selecionado">
        <Icon name="trash" />
      </button>
      <button className="toolbar-icon" type="button" onClick={resetView} title="Restaurar zoom" data-tip="Restaurar zoom" aria-label="Restaurar zoom">
        <Icon name="target" />
      </button>
      <NewTerminalDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreate={(o: TerminalOptions) => createNode('terminal', { title: o.title, preset: o.preset, cwd: o.cwd })}
      />
    </div>
  )
}
