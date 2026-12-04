import { useWorkspace } from '../store'
import { Icon } from './Icons'
import { createCanvasNode } from './createNode'
import type { NodeType } from '@shared/types'

const ACTIONS: Array<{ type: NodeType; name: string; icon: 'terminal' | 'note' | 'portal'; shortcut: string }> = [
  { type: 'terminal', name: 'Terminal', icon: 'terminal', shortcut: '⌘/Ctrl + N' },
  { type: 'note', name: 'Nota', icon: 'note', shortcut: 'Clique para criar' },
  { type: 'portal', name: 'Portal', icon: 'portal', shortcut: 'Clique para criar' }
]

export function EmptyState() {
  const nodes = useWorkspace((s) => s.workspace.nodes)
  if (nodes.length > 0) return null

  function create(type: NodeType) {
    const store = useWorkspace.getState()
    const node = createCanvasNode(type, store.workspace.nodes, store.workspace.viewport)
    store.addNode(node)
    store.select(node.id)
  }

  return (
    <div className="empty-state">
      <div className="empty-mark"><Icon name="portal" size={44} /></div>
      <h1 className="empty-title">Demaestro</h1>
      <p className="empty-tagline">Seu canvas espacial para agentes de IA</p>
      <div className="empty-actions">
        {ACTIONS.map((action) => (
          <button
            key={action.type}
            type="button"
            className="empty-card"
            onClick={() => create(action.type)}
          >
            <span className="empty-card-icon"><Icon name={action.icon} size={18} /></span>
            <span className="empty-card-name">{action.name}</span>
            <span className="empty-shortcut">{action.shortcut}</span>
          </button>
        ))}
      </div>
      <div className="empty-footer">
        <span className="empty-hint">Arraste para navegar · Ctrl+scroll para zoom</span>
        <button
          type="button"
          className="empty-help"
          onClick={() => window.dispatchEvent(new Event('demaestro:open-guide'))}
        >Primeiros passos</button>
      </div>
    </div>
  )
}

export default EmptyState
