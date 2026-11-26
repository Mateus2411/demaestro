export interface PortalApi {
  reload(): void
  focus(): void
  getUrl(): string
  loadUrl(url: string): void
}

type PortalMap = Map<string, PortalApi>

const store: PortalMap = new Map()

export const portals = {
  register(id: string, api: PortalApi): void {
    store.set(id, api)
  },
  unregister(id: string): void {
    store.delete(id)
  },
  get(id: string): PortalApi | undefined {
    return store.get(id)
  }
}