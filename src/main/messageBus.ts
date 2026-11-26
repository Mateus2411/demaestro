import { EventEmitter } from 'events'
import { randomBytes } from 'crypto'
import type { BusMessage } from '../shared/types'

type PublishInput = Omit<BusMessage, 'id' | 'ts'> & { id?: string }

const HISTORY_LIMIT = 500

export class MessageBus extends EventEmitter {
  private messages: BusMessage[] = []

  publish(input: PublishInput): BusMessage {
    const to = typeof input.to === 'string' ? input.to.trim() : ''
    const text = typeof input.text === 'string' ? input.text : ''
    if (!to || !text.trim()) throw new Error('destinatário e texto são obrigatórios')

    const message: BusMessage = {
      id: input.id ?? randomBytes(6).toString('hex'),
      from: String(input.from ?? 'cli'),
      to,
      text,
      ts: Date.now()
    }
    if (input.channel) message.channel = input.channel

    this.messages.push(message)
    if (this.messages.length > HISTORY_LIMIT) {
      this.messages.splice(0, this.messages.length - HISTORY_LIMIT)
    }
    this.emit('message', message)
    return message
  }

  reply(id: string, text: string): BusMessage | null {
    const original = this.get(id)
    if (!original) return null
    return this.publish({
      from: original.to,
      to: original.from,
      channel: original.channel,
      text
    })
  }

  inbox(to: string, limit = 50, since?: string): BusMessage[] {
    const max = Math.max(0, Math.floor(limit))
    if (max === 0) return []
    const start = since ? Math.max(0, this.messages.findIndex((m) => m.id === since) + 1) : 0
    const matches = this.messages
      .slice(start)
      .filter((m) => m.to === to || m.channel === to)
      .reverse()
    return matches.slice(0, max)
  }

  get(id: string): BusMessage | undefined {
    return this.messages.find((m) => m.id === id)
  }

  history(): BusMessage[] {
    return [...this.messages]
  }
}
