import { useWorkspace } from '../store'
import { Icon } from './Icons'
import { createCanvasNode } from './createNode'

export function sidebarBadge(count: number): string {
  return String(count)
}

interface WorkspaceSidebarProps {
  open?: boolean
  onToggle?(): void
}

export function WorkspaceSidebar({ open = true, onToggle = () => {} }: WorkspaceSidebarProps) {
  const name = useWorkspace((s) => s.workspace.name)
  const count = useWorkspace((s) => s.workspace.nodes.length)

  function addTerminal() {
    const store = useWorkspace.getState()
    const node = createCanvasNode('terminal', store.workspace.nodes, store.workspace.viewport)
    store.addNode(node)
    store.select(node.id)
  }

  if (!open) {
    return (
      <button
        type="button"
        className="sidebar-reveal"
        onClick={onToggle}
        title="Mostrar sidebar"
        aria-label="Mostrar sidebar"
      >
        <Icon name="panel" size={15} />
      </button>
    )
  }

  return (
    <aside className="workspace-sidebar" aria-label="Workspaces">
      <div className="sidebar-header">
        <div className="sidebar-traffic-lights" aria-hidden="true">
          <i className="traffic red" />
          <i className="traffic yellow" />
          <i className="traffic green" />
        </div>
        <div className="sidebar-header-actions">
          <button type="button" className="sidebar-plus" onClick={addTerminal} title="Novo terminal" aria-label="Criar terminal">
            <Icon name="plus" size={14} />
            <span className="sidebar-plus-chevron" aria-hidden="true"><Icon name="chevron-down" size={10} /></span>
          </button>
          <button
            type="button"
            className="sidebar-settings"
            onClick={() => window.dispatchEvent(new Event('demaestro:open-guide'))}
            title="Guia de primeiros passos"
            aria-label="Guia de primeiros passos"
          >
            <Icon name="help" size={15} />
          </button>
          <button
            type="button"
            className="sidebar-settings"
            onClick={() => window.dispatchEvent(new Event('demaestro:open-settings'))}
            title="Configurações"
            aria-label="Configurações"
          >
            <Icon name="settings" size={15} />
          </button>
          <button
            type="button"
            className="sidebar-panel"
            onClick={onToggle}
            title="Ocultar sidebar"
            aria-label="Ocultar sidebar"
          >
            <Icon name="panel" size={15} />
          </button>
        </div>
      </div>

      <label className="sidebar-search">
        <Icon name="search" size={14} />
        <input type="search" placeholder="Search Workspaces" aria-label="Buscar workspaces" readOnly />
      </label>

      <div className="workspace-card">
        <span className="workspace-card-icon"><Icon name="folder" size={18} /></span>
        <span className="workspace-card-info">
          <span className="workspace-name">{name}</span>
          <span className="workspace-path">~/</span>
        </span>
        <span className="workspace-badge" aria-label={`${count} nós`}>{sidebarBadge(count)}</span>
      </div>
    </aside>
  )
}

export default WorkspaceSidebar
