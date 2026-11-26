import { useState } from 'react'
import { useWorkspace } from '../store'
import NewTerminalDialog from './NewTerminalDialog'
import { Icon } from './Icons'
import { createCanvasNode } from './createNode'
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

  function dispatchEditIntent(eventName: 'demaestro:rename-node' | 'demaestro:edit-node') {
    if (!useWorkspace.getState().selectedId) return
    window.dispatchEvent(new CustomEvent(eventName))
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
      <button
        className={`toolbar-icon${connectFrom ? ' active' : ''}`}
        type="button"
        onClick={toggleConnect}
        title="Conectar nós"
        data-tip="Conectar"
        aria-label="Conectar nós"
        aria-pressed={Boolean(connectFrom)}
      >
        <Icon name="paperclip" />
      </button>
      <button className="toolbar-icon" type="button" onClick={() => setDialogOpen(true)} title="Novo terminal em diretório" data-tip="Diretório" aria-label="Criar terminal em diretório">
        <Icon name="folder" />
      </button>
      <button className="toolbar-icon" type="button" onClick={() => createNode('portal')} title="Novo portal" data-tip="Portal" aria-label="Criar portal">
        <Icon name="globe" />
      </button>
      <button
        className="toolbar-icon"
        type="button"
        onClick={() => dispatchEditIntent('demaestro:rename-node')}
        disabled={!selectedId}
        title="Renomear selecionado"
        data-tip="Renomear"
        aria-label="Renomear selecionado"
      >
        <Icon name="text" />
      </button>
      <button
        className="toolbar-icon"
        type="button"
        onClick={() => dispatchEditIntent('demaestro:edit-node')}
        disabled={!selectedId}
        title="Editar selecionado"
        data-tip="Editar"
        aria-label="Editar selecionado"
      >
        <Icon name="pencil" />
      </button>
      <NewTerminalDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreate={(o: TerminalOptions) => createNode('terminal', { title: o.title, preset: o.preset, cwd: o.cwd })}
      />
    </div>
  )
}
