import { contextBridge, ipcRenderer } from 'electron'
import type { BusMessage } from '@shared/types'
import { addChannel, removeChannel, shouldNotifyPage } from '@shared/busDelivery'

let nodeId = ''
const subscriptions = new Map<string, number>()

ipcRenderer.on('demaestro:init', (_event, id: unknown) => {
  nodeId = typeof id === 'string' ? id : ''
})

const bridge = {
  send(text: string, channel?: string) {
    const target = typeof channel === 'string' && channel.trim() ? channel.trim() : ''
    ipcRenderer.sendToHost('demaestro:send', {
      from: nodeId,
      to: target,
      channel: target || undefined,
      text: String(text ?? '')
    })
  },
  reply(id: string, text: string) {
    ipcRenderer.sendToHost('demaestro:reply', {
      from: nodeId,
      id: String(id ?? ''),
      text: String(text ?? '')
    })
  },
  onMessage(cb: (msg: BusMessage) => void, channel?: string) {
    const name = typeof channel === 'string' ? channel.trim() : ''
    if (name) {
      if (addChannel(subscriptions, name)) {
        ipcRenderer.sendToHost('demaestro:subscribe', { from: nodeId, channel: name })
      }
    }

    const handler = (_event: unknown, msg: BusMessage) => {
      if (shouldNotifyPage(msg, nodeId, name, new Set(subscriptions.keys()))) cb(msg)
    }
    ipcRenderer.on('demaestro:message', handler)

    let closed = false
    return () => {
      if (closed) return
      closed = true
      ipcRenderer.removeListener('demaestro:message', handler)
      if (name && removeChannel(subscriptions, name)) {
        ipcRenderer.sendToHost('demaestro:unsubscribe', { from: nodeId, channel: name })
      }
    }
  }
}

contextBridge.exposeInMainWorld('demaestro', bridge)
