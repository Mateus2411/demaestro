import { useEffect, useRef, useState } from 'react'
import { NodeShell } from './NodeShell'
import { useWorkspace } from '../store'
import { api } from '../api'
import { portals, shouldDeliver } from './portalRegistry'
import { registerPortalPage } from './portalPageBridge'
import { Icon } from './Icons'
import type { BusMessage, CanvasNode, PortalNode as PortalNodeType } from '@shared/types'

function normalizeUrl(url: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return url
  return 'https://' + url
}

export function PortalNode({ node }: { node: CanvasNode }) {
  const portal = node as PortalNodeType
  const webviewRef = useRef<any>(null)
  const subscriptionsRef = useRef<Set<string>>(new Set())
  const subscribeTokens = useRef<Map<string, number>>(new Map())
  const [address, setAddress] = useState(portal.url)
  const [busPreload, setBusPreload] = useState('')

  useEffect(() => {
    let alive = true
    void api.busPreload().then((preload) => {
      if (alive && preload) setBusPreload(preload)
    }).catch(() => {})
    return () => { alive = false }
  }, [])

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
      },
      accepts: (msg: BusMessage) => shouldDeliver(portal.id, subscriptionsRef.current, msg),
      postMessage: (msg: BusMessage) => {
        try { webviewRef.current?.send?.('demaestro:message', msg) } catch { /* ignore */ }
      }
    }
    portals.register(portal.id, api)
    return () => portals.unregister(portal.id)
  }, [portal.id])

  useEffect(() => {
    const view = webviewRef.current
    if (!busPreload || !view) return

    const sendInit = () => {
      try { view.send?.('demaestro:init', portal.id) } catch { /* ignore */ }
    }
    const detachPage = registerPortalPage(api, portal.id, view)
    sendInit()
    view.addEventListener?.('dom-ready', sendInit)

    const onIpc = (event: { channel: string; args?: unknown[] }) => {
      const payload = (event.args?.[0] ?? {}) as Record<string, unknown>
      const channel = typeof payload.channel === 'string' ? payload.channel : ''
      const origin = (() => {
        try { return new URL(String(view.getURL?.() ?? '')).origin } catch { return '' }
      })()

      if (event.channel === 'demaestro:send') {
        void api.busPublish({
          from: portal.id,
          to: channel,
          text: String(payload.text ?? ''),
          channel: channel || undefined,
          origin
        })
      } else if (event.channel === 'demaestro:reply') {
        void api.busPublish({
          from: portal.id,
          to: '',
          text: String(payload.text ?? ''),
          replyTo: String(payload.id ?? ''),
          origin
        })
      } else if (event.channel === 'demaestro:subscribe') {
        if (channel) {
          const token = (subscribeTokens.current.get(channel) ?? 0) + 1
          subscribeTokens.current.set(channel, token)
          void api.busSubscribe({ origin, channel }).then((allowed) => {
            if (allowed && subscribeTokens.current.get(channel) === token) subscriptionsRef.current.add(channel)
          }).catch(() => {})
        }
      } else if (event.channel === 'demaestro:unsubscribe') {
        if (channel) {
          subscribeTokens.current.set(channel, (subscribeTokens.current.get(channel) ?? 0) + 1)
          subscriptionsRef.current.delete(channel)
        }
      }
    }
    view.addEventListener?.('ipc-message', onIpc)

    return () => {
      detachPage()
      view.removeEventListener?.('dom-ready', sendInit)
      view.removeEventListener?.('ipc-message', onIpc)
    }
  }, [portal.id, busPreload])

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
      {busPreload && (
        <webview
          ref={webviewRef}
          className="portal-webview"
          src={portal.url}
          preload={busPreload}
          allowpopups={false}
        />
      )}
    </NodeShell>
  )
}

export default PortalNode
