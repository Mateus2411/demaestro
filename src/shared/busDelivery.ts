import type { BusMessage } from './types'

export function shouldNotifyPage(
  msg: BusMessage | null | undefined,
  nodeId: string,
  channel: string | undefined,
  subscriptions: Set<string>
): boolean {
  if (!msg || typeof msg !== 'object') return false
  if (msg.to && msg.to === nodeId) return true
  const name = typeof channel === 'string' ? channel.trim() : ''
  if (name) return msg.channel === name
  return Boolean(msg.channel && subscriptions.has(msg.channel))
}

export function addChannel(refs: Map<string, number>, name: string): boolean {
  const count = refs.get(name) ?? 0
  refs.set(name, count + 1)
  return count === 0
}

export function removeChannel(refs: Map<string, number>, name: string): boolean {
  const count = refs.get(name) ?? 0
  if (count <= 1) {
    refs.delete(name)
    return true
  }
  refs.set(name, count - 1)
  return false
}
