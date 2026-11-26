import type { BusMessage } from '@shared/types'
import { normalizeOrigin } from '@shared/origins'

export interface PortalApi {
  reload(): void
  focus(): void
  getUrl(): string
  loadUrl(url: string): void
  accepts(msg: BusMessage): boolean
  postMessage(msg: BusMessage): void
  getOrigin?(): string
}

type PortalMap = Map<string, PortalApi>

const store: PortalMap = new Map()

export function shouldDeliver(
  targetId: string,
  subscriptions: Set<string>,
  msg: BusMessage
): boolean {
  if (msg.to === targetId) return true
  return Boolean(msg.channel && subscriptions.has(msg.channel))
}

export const portals = {
  register(id: string, api: PortalApi): void {
    store.set(id, api)
  },
  unregister(id: string): void {
    store.delete(id)
  },
  get(id: string): PortalApi | undefined {
    return store.get(id)
  },
  async deliver(
    msg: BusMessage,
    allowed?: (origin: string) => boolean | Promise<boolean>
  ): Promise<void> {
    for (const api of store.values()) {
      if (!api.accepts(msg)) continue
      if (allowed) {
        const origin = normalizeOrigin(api.getOrigin?.() ?? api.getUrl?.() ?? '')
        if (!(await allowed(origin))) continue
      }
      try {
        api.postMessage(msg)
      } catch (error) {
        console.error('Failed to deliver message to portal:', error)
      }
    }
  }
}
