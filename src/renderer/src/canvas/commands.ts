import type { IconName } from './Icons'

export type { IconName }

export type CommandCategory =
  | 'General'
  | 'Workspace'
  | 'Terminals'
  | 'Notes'
  | 'Portals'
  | 'Agents'
  | 'Settings'

export const COMMAND_CATEGORIES: CommandCategory[] = [
  'General',
  'Workspace',
  'Terminals',
  'Notes',
  'Portals',
  'Agents',
  'Settings'
]

export interface Command {
  id: string
  label: string
  hint: string
  category: CommandCategory
  icon: IconName
  event?: string
  run?: () => void
  shortcut?: string
  keywords?: string[]
}

const BUILTIN_COMMANDS: Command[] = [
  { id: 'new-terminal', label: 'Novo terminal', hint: 'Criar terminal no centro do canvas', category: 'Terminals', icon: 'terminal', event: 'demaestro:create-terminal', shortcut: 'Ctrl+N', keywords: ['shell', 'console', 'tty'] },
  { id: 'new-note', label: 'Nova nota', hint: 'Criar nota no canvas', category: 'Notes', icon: 'note', event: 'demaestro:create-note', keywords: ['texto', 'markdown'] },
  { id: 'new-portal', label: 'Novo portal', hint: 'Abrir um portal web no canvas', category: 'Portals', icon: 'portal', event: 'demaestro:create-portal', keywords: ['browser', 'web', 'site', 'url'] },
  { id: 'vault-compose', label: 'Nota no vault', hint: 'Criar nota Markdown no vault conectado', category: 'Notes', icon: 'pencil', event: 'demaestro:open-vault-compose', keywords: ['obsidian', 'markdown', 'vault'] },
  { id: 'vault-explorer', label: 'Explorador da vault', hint: 'Ver pastas e editar notas do vault', category: 'Notes', icon: 'folder', event: 'demaestro:open-vault-explorer', keywords: ['obsidian', 'arquivos', 'pastas'] },
  { id: 'preset-chat', label: 'Chat de preset', hint: 'Montar um preset com ajuda de um agente', category: 'Agents', icon: 'text', event: 'demaestro:open-preset-chat', keywords: ['ia', 'agente', 'prompt'] },
  { id: 'layers', label: 'Camadas', hint: 'Mostrar ou ocultar camadas', category: 'Workspace', icon: 'layers', event: 'demaestro:toggle-layers', keywords: ['z-index', 'ordem'] },
  { id: 'minimap', label: 'Minimapa', hint: 'Mostrar ou ocultar minimapa', category: 'Workspace', icon: 'map', event: 'demaestro:toggle-minimap', keywords: ['mapa', 'navegação'] },
  { id: 'sidebar', label: 'Sidebar', hint: 'Mostrar ou ocultar a sidebar', category: 'Workspace', icon: 'panel', event: 'demaestro:toggle-sidebar', keywords: ['barra lateral', 'painel'] },
  { id: 'settings', label: 'Configurações', hint: 'Abrir configurações do Demaestro', category: 'Settings', icon: 'settings', event: 'demaestro:open-settings', shortcut: 'Ctrl+,', keywords: ['preferências', 'opções'] },
  { id: 'guide', label: 'Guia de primeiros passos', hint: 'Aprender a vincular notas, nuvem e agentes', category: 'General', icon: 'help', event: 'demaestro:open-guide', keywords: ['tutorial', 'ajuda', 'onboarding'] },
  { id: 'cloud-connect', label: 'Nuvem: conectar', hint: 'Conectar a conta na nuvem', category: 'Settings', icon: 'globe', event: 'demaestro:cloud-connect', keywords: ['login', 'conta', 'sync'] },
  { id: 'cloud-sync', label: 'Nuvem: sincronizar agora', hint: 'Enviar workspace e registry para a nuvem', category: 'Workspace', icon: 'reload', event: 'demaestro:cloud-sync', keywords: ['sync', 'upload', 'nuvem'] },
  { id: 'flow', label: 'Fluxo: criar a partir de descrição', hint: 'Pedir à IA para montar nós e conexões', category: 'Agents', icon: 'target', event: 'demaestro:create-flow', keywords: ['ia', 'workflow', 'automação'] },
  { id: 'awareness', label: 'Consciência do agente', hint: 'Ver identidade, ambiente e controles do agente', category: 'Agents', icon: 'search', event: 'demaestro:open-awareness', keywords: ['agente', 'status', 'contexto'] },
  { id: 'settings-theme', label: 'Tema da interface', hint: 'Escolher tema, cor de destaque ou tema personalizado', category: 'Settings', icon: 'settings', event: 'demaestro:open-settings', keywords: ['dark', 'light', 'nord', 'solarized', 'contraste', 'accent', 'aparência', 'cores'] },
  { id: 'settings-vault', label: 'Vault do Obsidian', hint: 'Configurar a pasta do vault', category: 'Settings', icon: 'folder', event: 'demaestro:open-settings', keywords: ['obsidian', 'notas', 'pasta', 'path'] },
  { id: 'settings-updates', label: 'Atualizações', hint: 'Verificar ou instalar atualizações do Demaestro', category: 'Settings', icon: 'reload', event: 'demaestro:open-settings', keywords: ['update', 'versão', 'instalar'] },
  { id: 'settings-cloud', label: 'Configurações da nuvem', hint: 'Ajustar URL, e-mail e token da nuvem', category: 'Settings', icon: 'globe', event: 'demaestro:open-settings', keywords: ['token', 'email', 'url', 'conta'] }
]

/** Mantido para compatibilidade com testes/importações existentes. */
export const COMMANDS: Command[] = BUILTIN_COMMANDS

const dynamicCommands = new Map<string, Command>()
const listeners = new Set<() => void>()
const RECENT_KEY = 'demaestro.commandPalette.recent'
const RECENT_LIMIT = 6

function notifyCommandsChanged(): void {
  for (const listener of listeners) listener()
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('demaestro:commands-changed'))
  }
}

export function getCommands(): Command[] {
  return [...BUILTIN_COMMANDS, ...dynamicCommands.values()]
}

export function registerCommands(commands: Command[]): () => void {
  const ids: string[] = []
  for (const command of commands) {
    if (!command?.id) continue
    dynamicCommands.set(command.id, command)
    ids.push(command.id)
  }
  if (ids.length) notifyCommandsChanged()
  return () => unregisterCommands(ids)
}

export function unregisterCommands(ids: string[]): void {
  let changed = false
  for (const id of ids) changed = dynamicCommands.delete(id) || changed
  if (changed) notifyCommandsChanged()
}

export function subscribeCommands(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

function fuzzyScore(haystack: string, needle: string): number {
  const h = normalize(haystack)
  const n = normalize(needle)
  if (!n) return 1
  if (h === n) return 100
  if (h.startsWith(n)) return 90
  const words = h.split(/[\s:._-]+/).filter(Boolean)
  if (words.some((word) => word.startsWith(n))) return 80
  if (h.includes(n)) return 70
  // subsequence match (supports "VAU" -> "vault")
  let hi = 0
  let score = 0
  let streak = 0
  for (let ni = 0; ni < n.length; ni += 1) {
    const ch = n[ni]
    let found = -1
    while (hi < h.length) {
      if (h[hi] === ch) { found = hi; hi += 1; break }
      hi += 1
    }
    if (found < 0) return 0
    const boundary = found === 0 || /[\s:._-]/.test(h[found - 1] ?? '')
    streak = boundary ? streak + 2 : 0
    score += 10 + streak + (boundary ? 6 : 0)
  }
  return score > 0 ? 40 + Math.min(score, 25) : 0
}

export function scoreCommand(command: Command, query: string): number {
  const fields = [command.label, command.hint, command.category, ...(command.keywords ?? [])]
  let best = 0
  for (const field of fields) {
    const score = fuzzyScore(field, query)
    if (score > best) best = score
  }
  // small boost for label matches
  best += Math.round(fuzzyScore(command.label, query) * 0.3)
  return best
}

export function filterCommands(query: string, commands: Command[] = getCommands()): Command[] {
  const needle = query.trim()
  if (!needle) return [...commands]
  return commands
    .map((command) => ({ command, score: scoreCommand(command, needle) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.command.label.localeCompare(b.command.label))
    .map((entry) => entry.command)
}

export function getRecentCommandIds(): string[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((id): id is string => typeof id === 'string').slice(0, RECENT_LIMIT)
  } catch {
    return []
  }
}

export function rememberRecentCommand(id: string): string[] {
  if (typeof localStorage === 'undefined') return []
  const next = [id, ...getRecentCommandIds().filter((entry) => entry !== id)].slice(0, RECENT_LIMIT)
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)) } catch { /* ignore quota/privacy */ }
  return next
}

export function resolveRecentCommands(commands: Command[] = getCommands()): Command[] {
  const byId = new Map(commands.map((command) => [command.id, command]))
  return getRecentCommandIds()
    .map((id) => byId.get(id))
    .filter((command): command is Command => Boolean(command))
}

export function runCommand(command: Command): void {
  rememberRecentCommand(command.id)
  if (command.run) {
    command.run()
    return
  }
  if (command.event && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(command.event))
  }
}

// Expose a small registry for runtime/plugin registration in the renderer.
if (typeof globalThis !== 'undefined') {
  const key = '__demaestroCommands'
  const host = globalThis as unknown as Record<string, unknown>
  if (!host[key]) {
    host[key] = { registerCommands, unregisterCommands, getCommands, subscribeCommands }
  }
}
