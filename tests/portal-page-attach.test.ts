import { describe, it, expect, vi } from 'vitest'
import { registerPortalPage } from '../src/renderer/src/canvas/portalPageBridge'

function makeWebview(webContentsId?: number) {
  const listeners = new Map<string, Set<() => void>>()
  return {
    getWebContentsId: webContentsId === undefined ? undefined : () => webContentsId,
    addEventListener: (type: string, cb: () => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(cb)
    },
    removeEventListener: (type: string, cb: () => void) => {
      listeners.get(type)?.delete(cb)
    },
    emit: (type: string) => {
      for (const cb of Array.from(listeners.get(type) ?? [])) cb()
    },
    listenerCount: (type: string) => listeners.get(type)?.size ?? 0
  }
}

function makeApi() {
  return { pageAttach: vi.fn(), pageDetach: vi.fn() }
}

describe('registerPortalPage', () => {
  it('attaches the webview on dom-ready and detaches on cleanup', () => {
    const api = makeApi()
    const webview = makeWebview(77)
    const detach = registerPortalPage(api, 'p1', webview as any)

    webview.emit('dom-ready')
    expect(api.pageAttach).toHaveBeenCalledWith('p1', 77)

    detach()
    expect(api.pageDetach).toHaveBeenCalledWith('p1')
    expect(webview.listenerCount('dom-ready')).toBe(0)
  })

  it('does not attach after cleanup', () => {
    const api = makeApi()
    const webview = makeWebview(77)
    const detach = registerPortalPage(api, 'p1', webview as any)
    detach()
    webview.emit('dom-ready')
    expect(api.pageAttach).not.toHaveBeenCalled()
  })

  it('ignores a webview without getWebContentsId', () => {
    const api = makeApi()
    const webview = makeWebview()
    const detach = registerPortalPage(api, 'p1', webview as any)
    webview.emit('dom-ready')
    expect(api.pageAttach).not.toHaveBeenCalled()
    detach()
  })
})
