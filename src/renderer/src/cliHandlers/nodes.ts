import { normalizeNodeTitle, resolveNodeTarget } from '@shared/nodeNames'
import type { StoreState } from '../store'

export interface NodeHandlerCtx {
  store: StoreState
  sourceTerminalId: string
}

export async function handleNode(action: string, payload: any, ctx: NodeHandlerCtx): Promise<any> {
  if (action !== 'rename') throw new Error('ação de nó desconhecida: ' + action)
  const { store } = ctx
  const p = payload ?? {}
  const title = normalizeNodeTitle(p.name ?? p.title)
  if (!title) throw new Error('nome inválido: informe um nome para a janela')

  const target = String(p.target ?? ctx.sourceTerminalId ?? '')
  const resolved = resolveNodeTarget(store.workspace.nodes, target)
  if (!resolved.node) throw new Error(resolved.error ?? 'nó não encontrado')

  const previousTitle = resolved.node.title
  if (title !== previousTitle) store.updateNode(resolved.node.id, { title })
  return { id: resolved.node.id, type: resolved.node.type, title, previousTitle }
}
