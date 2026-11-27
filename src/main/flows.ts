import type { PresetId } from '../shared/types'

export interface FlowAction {
  type: 'create-terminal' | 'create-note' | 'open-portal' | 'connect'
  preset?: PresetId
  title?: string
  url?: string
  from?: string
  to?: string
}

export interface Flow {
  description: string
  actions: FlowAction[]
}

const URL_RE = /https?:\/\/[^\s"'<>]+/i

function presetFor(text: string): PresetId {
  if (/\bclaude\b/i.test(text)) return 'claude'
  if (/\bcodex\b/i.test(text)) return 'codex'
  if (/\b(opencode|open code)\b/i.test(text)) return 'opencode'
  if (/\bgemini\b/i.test(text)) return 'gemini'
  return 'shell'
}

/** Converte uma descrição em linguagem natural numa sequência de ações do canvas. */
export function buildFlow(description: string): Flow {
  const text = String(description ?? '').trim()
  if (!text) return { description: text, actions: [] }

  const actions: FlowAction[] = []
  const lower = text.toLowerCase()
  const url = text.match(URL_RE)?.[0]

  if (/\b(terminal|shell|comando|teste|build|rodar|executar|script)\b/i.test(text) || !/\b(nota|portal|site|página)\b/i.test(text)) {
    actions.push({ type: 'create-terminal', preset: presetFor(lower) })
  }
  if (/\b(nota|anotação|anotar|documento|plano|spec|registro)\b/i.test(text)) {
    actions.push({ type: 'create-note', title: 'Nota do fluxo' })
  }
  if (url || /\b(portal|site|página|web|url)\b/i.test(text)) {
    actions.push({ type: 'open-portal', url: url ?? 'about:blank', title: 'Portal do fluxo' })
  }
  if (actions.length > 1 && /conect|ligar|juntar|wire|fluxo/i.test(lower)) {
    actions.push({ type: 'connect', from: '0', to: '1' })
  }
  return { description: text, actions }
}
