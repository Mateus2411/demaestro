export interface Command {
  id: string
  label: string
  hint: string
  event: string
}

export const COMMANDS: Command[] = [
  { id: 'new-terminal', label: 'Novo terminal', hint: 'Criar terminal no centro do canvas (Ctrl+N)', event: 'demaestro:create-terminal' },
  { id: 'new-note', label: 'Nova nota', hint: 'Criar nota no canvas', event: 'demaestro:create-note' },
  { id: 'vault-compose', label: 'Nota no vault', hint: 'Criar nota Markdown no vault conectado', event: 'demaestro:open-vault-compose' },
  { id: 'vault-explorer', label: 'Explorador da vault', hint: 'Ver pastas e editar notas do vault', event: 'demaestro:open-vault-explorer' },
  { id: 'preset-chat', label: 'Chat de preset', hint: 'Montar um preset com ajuda de um agente', event: 'demaestro:open-preset-chat' },
  { id: 'layers', label: 'Camadas', hint: 'Mostrar ou ocultar camadas', event: 'demaestro:toggle-layers' },
  { id: 'minimap', label: 'Minimapa', hint: 'Mostrar ou ocultar minimapa', event: 'demaestro:toggle-minimap' },
  { id: 'sidebar', label: 'Sidebar', hint: 'Mostrar ou ocultar a sidebar', event: 'demaestro:toggle-sidebar' },
  { id: 'settings', label: 'Configurações', hint: 'Abrir configurações', event: 'demaestro:open-settings' },
  { id: 'guide', label: 'Guia de primeiros passos', hint: 'Aprender a vincular notas, nuvem e agentes', event: 'demaestro:open-guide' },
  { id: 'cloud-connect', label: 'Nuvem: conectar', hint: 'Conectar a conta na nuvem', event: 'demaestro:cloud-connect' },
  { id: 'cloud-sync', label: 'Nuvem: sincronizar agora', hint: 'Enviar workspace e registry para a nuvem', event: 'demaestro:cloud-sync' },
  { id: 'flow', label: 'Fluxo: criar a partir de descrição', hint: 'Pedir à IA para montar nós e conexões', event: 'demaestro:create-flow' },
  { id: 'awareness', label: 'Consciência do agente', hint: 'Ver identidade, ambiente e controles do agente', event: 'demaestro:open-awareness' }
]

export function filterCommands(query: string): Command[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return COMMANDS
  return COMMANDS.filter((command) =>
    `${command.label} ${command.hint}`.toLowerCase().includes(needle))
}
