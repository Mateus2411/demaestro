import { Icon } from './Icons'
import { useWorkspace } from '../store'

export function QuickActions() {
  const hasNodes = useWorkspace((s) => s.workspace.nodes.length > 0)
  if (!hasNodes) return null

  return (
    <div className="quick-dock" role="group" aria-label="Ações rápidas do Obsidian">
      <button
        type="button"
        className="quick-action"
        aria-label="Nota no vault"
        title="Criar nota Markdown no vault conectado"
        onClick={() => window.dispatchEvent(new CustomEvent('demaestro:open-vault-compose'))}
      >
        <Icon name="note" size={14} />
        <span>Nota no vault</span>
      </button>
      <button
        type="button"
        className="quick-action"
        aria-label="Explorador da vault"
        title="Ver pastas e editar notas do vault"
        onClick={() => window.dispatchEvent(new CustomEvent('demaestro:open-vault-explorer'))}
      >
        <Icon name="folder" size={14} />
        <span>Explorador da vault</span>
      </button>
      <button
        type="button"
        className="quick-action"
        aria-label="Chat de preset"
        title="Montar um preset com ajuda de um agente"
        onClick={() => window.dispatchEvent(new CustomEvent('demaestro:open-preset-chat'))}
      >
        <Icon name="settings" size={14} />
        <span>Chat de preset</span>
      </button>
    </div>
  )
}

export default QuickActions
