export interface PortalPageApi {
  pageAttach(portalId: string, webContentsId: number): Promise<boolean> | boolean
  pageDetach(portalId: string): void
}

interface WebviewLike {
  getWebContentsId?(): number
  addEventListener?(type: string, cb: () => void): void
  removeEventListener?(type: string, cb: () => void): void
}

export function registerPortalPage(api: PortalPageApi, portalId: string, webview: WebviewLike): () => void {
  if (typeof webview?.getWebContentsId !== 'function' || typeof webview.addEventListener !== 'function') {
    return () => {}
  }

  const onReady = () => {
    try {
      const id = webview.getWebContentsId!()
      if (Number.isFinite(id)) void api.pageAttach(portalId, id)
    } catch {
      // webview still initializing
    }
  }

  webview.addEventListener('dom-ready', onReady)
  return () => {
    try {
      webview.removeEventListener?.('dom-ready', onReady)
    } catch {
      // webview already gone
    }
    try {
      api.pageDetach(portalId)
    } catch {
      // ignore
    }
  }
}
