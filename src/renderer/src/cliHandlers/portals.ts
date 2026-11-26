import type { CanvasNode, PortalNode as PortalNodeType } from '@shared/types'
import { DEFAULT_PORTAL_W, DEFAULT_PORTAL_H } from '@shared/types'
import { cryptoRandomId } from '@shared/workspace'
import type { StoreState } from '../store'
import { portals } from '../canvas/portalRegistry'

export interface HandlerCtx {
  store: StoreState
  sourceTerminalId: string
}

function normalizeUrl(url: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return url
  return 'https://' + url
}

function portalNodes(store: StoreState): PortalNodeType[] {
  return store.workspace.nodes.filter((n): n is PortalNodeType => n.type === 'portal')
}

function resolveTarget(store: StoreState, target: unknown): PortalNodeType {
  const t = String(target ?? '')
  const nodes = portalNodes(store)

  const throwAmbiguous = (candidates: PortalNodeType[]): never => {
    const list = candidates.map((c) => `${c.id} (${c.title})`).join(', ')
    throw new Error('ambiguous portal target: ' + t + ' -> ' + list)
  }

  // 1. id exato
  let candidates = nodes.filter((n) => n.id === t)
  if (candidates.length === 1) return candidates[0]
  if (candidates.length > 1) throwAmbiguous(candidates)

  // 2. título exato
  candidates = nodes.filter((n) => n.title === t)
  if (candidates.length === 1) return candidates[0]
  if (candidates.length > 1) throwAmbiguous(candidates)

  // 3. case-insensitive
  const lower = t.toLowerCase()
  candidates = nodes.filter((n) => n.title.toLowerCase() === lower)
  if (candidates.length === 1) return candidates[0]
  if (candidates.length > 1) throwAmbiguous(candidates)

  // 4. prefixo único
  candidates = nodes.filter(
    (n) => n.id.startsWith(t) || n.title.toLowerCase().startsWith(lower)
  )
  if (candidates.length === 1) return candidates[0]
  if (candidates.length === 0) throw new Error('portal not found: ' + t)
  throw new Error('ambiguous portal target: ' + t + ' -> ' + candidates.map((c) => `${c.id} (${c.title})`).join(', '))
}

export async function handlePortal(action: string, payload: any, ctx: HandlerCtx): Promise<any> {
  const store = ctx.store
  const p = payload ?? {}

  switch (action) {
    case 'list': {
      return portalNodes(store).map((n) => ({ id: n.id, title: n.title, url: n.url }))
    }
    case 'create': {
      const url = normalizeUrl(String(p.url ?? ''))
      const title = p.title != null ? String(p.title) : 'Portal'
      const id = cryptoRandomId()
      const z = store.workspace.nodes.reduce((m, n) => Math.max(m, n.z), 0) + 1
      const node: PortalNodeType = {
        id,
        type: 'portal',
        title,
        frame: { x: 100, y: 100, w: DEFAULT_PORTAL_W, h: DEFAULT_PORTAL_H },
        z,
        url
      }
      store.addNode(node as CanvasNode)
      return { id, title, url }
    }
    case 'goto': {
      const node = resolveTarget(store, p.target)
      const url = normalizeUrl(String(p.url ?? ''))
      store.updateNode(node.id, { url })
      const api = portals.get(node.id)
      if (api) api.loadUrl(url)
      return { id: node.id, title: node.title, url }
    }
    case 'reload': {
      const node = resolveTarget(store, p.target)
      const api = portals.get(node.id)
      if (api) api.reload()
      return { ok: true }
    }
    case 'close': {
      const node = resolveTarget(store, p.target)
      portals.unregister(node.id)
      store.removeNode(node.id)
      return { ok: true }
    }
    case 'focus': {
      const node = resolveTarget(store, p.target)
      store.select(node.id)
      const zoom = store.workspace.viewport?.zoom ?? 1
      const cx = node.frame.x + node.frame.w / 2
      const cy = node.frame.y + node.frame.h / 2
      store.setViewport({ x: -cx * zoom, y: -cy * zoom, zoom })
      return { ok: true }
    }
    default:
      throw new Error('unknown portal action: ' + action)
  }
}