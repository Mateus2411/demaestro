import { useEffect, useRef, useState } from 'react'
import { NodeShell } from './NodeShell'
import { useWorkspace } from '../store'
import { portals } from './portalRegistry'
import { Icon } from './Icons'
import type { CanvasNode, PortalNode as PortalNodeType } from '@shared/types'

function normalizeUrl(url: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return url
  return 'https://' + url
}

export function PortalNode({ node }: { node: CanvasNode }) {
  const portal = node as PortalNodeType
  const webviewRef = useRef<any>(null)
  const [address, setAddress] = useState(portal.url)

  useEffect(() => {
    const api = {
      reload: () => {
        try { webviewRef.current?.reload?.() } catch { /* ignore */ }
      },
      focus: () => {
        try { webviewRef.current?.focus?.() } catch { /* ignore */ }
      },
      getUrl: () => {
        try { return webviewRef.current?.getURL?.() ?? portal.url } catch { return portal.url }
      },
      loadUrl: (url: string) => {
        const next = normalizeUrl(url)
        if (webviewRef.current) webviewRef.current.src = next
        setAddress(next)
      }
    }
    portals.register(portal.id, api)
    return () => portals.unregister(portal.id)
  }, [portal.id])

  useEffect(() => {
    setAddress(portal.url)
  }, [portal.url])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const next = normalizeUrl(address)
    useWorkspace.getState().updateNode(portal.id, { url: next })
    if (webviewRef.current) webviewRef.current.src = next
    setAddress(next)
  }

  return (
    <NodeShell node={node}>
      <div className="portal-bar">
        <span className="portal-site-icon"><Icon name="globe" size={12} /></span>
        <button type="button" className="portal-button" title="Voltar" aria-label="Voltar" onClick={() => webviewRef.current?.goBack?.()}><Icon name="chevron-left" size={14} /></button>
        <button type="button" className="portal-button" title="Avançar" aria-label="Avançar" onClick={() => webviewRef.current?.goForward?.()}><Icon name="chevron-right" size={14} /></button>
        <button type="button" className="portal-button" title="Recarregar" aria-label="Recarregar" onClick={() => webviewRef.current?.reload?.()}><Icon name="reload" size={13} /></button>
        <form onSubmit={submit} style={{ display: 'flex', flex: 1, minWidth: 0 }}>
          <input
            className="portal-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            aria-label="Endereço do portal"
          />
        </form>
      </div>
      <webview
        ref={webviewRef}
        className="portal-webview"
        src={portal.url}
        allowpopups={false}
      />
    </NodeShell>
  )
}

export default PortalNode
