import { useEffect, useRef, useState } from 'react'
import { NodeShell } from './NodeShell'
import { useWorkspace } from '../store'
import { portals } from './portalRegistry'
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
        <form onSubmit={submit} style={{ display: 'flex', width: '100%' }}>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            style={{ flex: 1 }}
          />
          <button type="submit">Go</button>
        </form>
      </div>
      <webview
        ref={webviewRef}
        src={portal.url}
        allowpopups={false}
        style={{ width: '100%', height: '100%', border: 'none' }}
      />
    </NodeShell>
  )
}

export default PortalNode