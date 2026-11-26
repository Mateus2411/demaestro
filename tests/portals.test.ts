import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handlePortal } from '@renderer/cliHandlers/portals'

const portalsMock = vi.hoisted(() => ({
  register: vi.fn(),
  unregister: vi.fn(),
  get: vi.fn()
}))

vi.mock('@renderer/canvas/portalRegistry', () => ({
  portals: portalsMock
}))

function makeStore() {
  const store: any = {
    workspace: { nodes: [] as any[], viewport: { x: 0, y: 0, zoom: 1 } },
    addNode: vi.fn((node: any) => { store.workspace.nodes.push(node) }),
    updateNode: vi.fn((id: string, patch: any) => {
      const n = store.workspace.nodes.find((x: any) => x.id === id)
      if (n) Object.assign(n, patch)
    }),
    removeNode: vi.fn((id: string) => {
      store.workspace.nodes = store.workspace.nodes.filter((n: any) => n.id !== id)
    }),
    select: vi.fn(),
    setViewport: vi.fn()
  }
  return store
}

describe('portals handler', () => {
  let store: any
  beforeEach(() => {
    store = makeStore()
    vi.clearAllMocks()
    portalsMock.get.mockReset()
    portalsMock.unregister.mockReset()
  })

  it('create -> list -> goto -> reload -> close', async () => {
    const ctx = { store, sourceTerminalId: 't1' }
    const created: any = await handlePortal('create', { url: 'example.com', title: 'P' }, ctx)
    expect(created.url).toBe('https://example.com')
    expect(created.title).toBe('P')

    const list: any = await handlePortal('list', {}, ctx)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: created.id, title: 'P', url: 'https://example.com' })

    const api = { reload: vi.fn(), focus: vi.fn(), getUrl: vi.fn(), loadUrl: vi.fn() }
    portalsMock.get.mockReturnValue(api)

    const gotoRes: any = await handlePortal('goto', { target: created.id, url: 'http://test.com' }, ctx)
    expect(gotoRes.url).toBe('http://test.com')
    expect(api.loadUrl).toHaveBeenCalledWith('http://test.com')

    portalsMock.get.mockReturnValue(api)
    const reloadRes: any = await handlePortal('reload', { target: created.id }, ctx)
    expect(reloadRes).toEqual({ ok: true })
    expect(api.reload).toHaveBeenCalled()

    const closeRes: any = await handlePortal('close', { target: created.id }, ctx)
    expect(closeRes).toEqual({ ok: true })
    expect(portalsMock.unregister).toHaveBeenCalledWith(created.id)
    expect(store.removeNode).toHaveBeenCalledWith(created.id)

    const list2: any = await handlePortal('list', {}, ctx)
    expect(list2).toHaveLength(0)
  })

  it('completes URL without scheme', async () => {
    const ctx = { store, sourceTerminalId: 't1' }
    const created: any = await handlePortal('create', { url: 'example.com' }, ctx)
    expect(created.url).toBe('https://example.com')
  })

  it('throws on ambiguous target', async () => {
    const ctx = { store, sourceTerminalId: 't1' }
    await handlePortal('create', { url: 'a.com', title: 'Dup' }, ctx)
    await handlePortal('create', { url: 'b.com', title: 'Dup' }, ctx)
    await expect(handlePortal('reload', { target: 'Dup' }, ctx)).rejects.toThrow()
  })
})