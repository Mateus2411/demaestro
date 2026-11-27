import { useWorkspace } from '../store'
import { Icon } from './Icons'
import { duplicateNode } from './createNode'
import { api } from '../api'
import type { NodeType, NoteNode as NoteNodeType } from '@shared/types'

function iconFor(type: NodeType): 'terminal' | 'note' | 'portal' {
  return type === 'terminal' ? 'terminal' : type === 'note' ? 'note' : 'portal'
}

export function ContextToolbar() {
  const selectedId = useWorkspace((s) => s.selectedId)
  const nodes = useWorkspace((s) => s.workspace.nodes)
  const connectFrom = useWorkspace((s) => s.connectFrom)
  const node = nodes.find((n) => n.id === selectedId)
  if (!node) return null
  const vaultPath = node.type === 'note' ? (node as NoteNodeType).vaultPath : null

  return (
    <div className="context-toolbar" role="toolbar" aria-label={`Ações para ${node.title}`}>
      <span className="context-icon"><Icon name={iconFor(node.type)} size={13} /></span>
      <span className="context-title">{node.title}</span>
      <button
        type="button"
        className="context-action"
        title="Renomear selecionado (F2)"
        aria-label="Renomear selecionado (F2)"
        onClick={() => window.dispatchEvent(new CustomEvent('demaestro:rename-node'))}
      >
        <Icon name="text" size={14} />
      </button>
      {vaultPath && (
        <>
          <button
            type="button"
            className="context-action"
            title="Abrir no Obsidian"
            aria-label="Abrir no Obsidian"
            onClick={() => { void api.vaultOpen(vaultPath).catch(() => {}) }}
          >
            <Icon name="folder" size={14} />
          </button>
          <button
            type="button"
            className="context-action"
            title="Sincronizar nota"
            aria-label="Sincronizar nota"
            onClick={() => {
              void api.vaultRead(vaultPath).then((content) => {
                useWorkspace.getState().updateNode(node.id, { content })
              }).catch(() => {})
            }}
          >
            <Icon name="reload" size={14} />
          </button>
        </>
      )}
      <button
        type="button"
        className={`context-action${connectFrom === node.id ? ' active' : ''}`}
        title="Conectar este nó"
        aria-label="Conectar este nó"
        onClick={() => useWorkspace.getState().setConnectFrom(connectFrom === node.id ? null : node.id)}
      >
        <Icon name="link" size={14} />
      </button>
      <button
        type="button"
        className="context-action"
        title="Duplicar nó"
        aria-label="Duplicar nó"
        onClick={() => {
          const store = useWorkspace.getState()
          const current = store.workspace.nodes.find((n) => n.id === node.id)
          if (!current) return
          const copy = duplicateNode(current, store.workspace.nodes)
          store.addNode(copy)
          store.select(copy.id)
        }}
      >
        <Icon name="copy" size={14} />
      </button>
      <button
        type="button"
        className="context-action danger"
        title="Excluir nó"
        aria-label="Excluir nó"
        onClick={() => {
          const store = useWorkspace.getState()
          store.removeNode(node.id)
          store.select(null)
          if (store.connectFrom === node.id) store.setConnectFrom(null)
        }}
      >
        <Icon name="trash" size={14} />
      </button>
    </div>
  )
}

export default ContextToolbar
