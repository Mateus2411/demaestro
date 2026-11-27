import { resolveNodeTarget } from '@shared/nodeNames'
import type { StoreState } from '../store'

export interface AwarenessHandlerCtx {
  store: StoreState
  viewportSize?: { w: number; h: number }
}

/** Ações de administração do agente sobre o canvas, vindas do CLI ou do painel. */
export async function handleAwarenessControl(
  action: string,
  payload: any,
  ctx: AwarenessHandlerCtx
): Promise<any> {
  if (action !== 'focus') throw new Error('ação de consciência desconhecida: ' + action)
  const target = String(payload?.target ?? ctx.store.selectedId ?? '')
  const resolved = resolveNodeTarget(ctx.store.workspace.nodes, target)
  if (!resolved.node) throw new Error(resolved.error ?? 'nó não encontrado')

  const size = ctx.viewportSize ?? { w: 1200, h: 800 }
  const zoom = ctx.store.workspace.viewport.zoom || 1
  const node = resolved.node
  ctx.store.setViewport({
    x: size.w / 2 - (node.frame.x + node.frame.w / 2) * zoom,
    y: size.h / 2 - (node.frame.y + node.frame.h / 2) * zoom,
    zoom
  })
  ctx.store.select(node.id)
  return { id: node.id, focused: true }
}
