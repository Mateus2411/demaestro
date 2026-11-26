import { describe, it, expect, vi } from 'vitest'
import { MessageBus } from '../src/main/messageBus'

describe('MessageBus', () => {
  it('publishes, delivers to inbox and limits history', () => {
    const bus = new MessageBus()
    const onMessage = vi.fn()
    bus.on('message', onMessage)
    for (let i = 0; i < 510; i++) bus.publish({ from: 'cli', to: 'canal', text: 'm' + i })
    expect(bus.history().length).toBe(500)
    expect(onMessage).toHaveBeenCalledTimes(510)
    expect(bus.inbox('canal', 2).map((m) => m.text)).toEqual(['m509', 'm508'])
  })

  it('replies to the original sender and finds by id', () => {
    const bus = new MessageBus()
    const first = bus.publish({ from: 'portal-1', to: 'term-1', text: 'oi' })
    const answer = bus.reply(first.id, 'recebido')
    expect(answer?.to).toBe('portal-1')
    expect(bus.get(first.id)?.text).toBe('oi')
  })

  it('does not leak the original channel when replying', () => {
    const bus = new MessageBus()
    const first = bus.publish({ from: 'portal-1', to: 'term-1', channel: 'geral', text: 'oi' })
    const answer = bus.reply(first.id, 'recebido')
    expect(answer?.channel).toBeUndefined()
    expect(bus.inbox('geral').map((m) => m.text)).toEqual(['oi'])
  })

  it('ignores empty targets and text', () => {
    const bus = new MessageBus()
    expect(() => bus.publish({ from: 'cli', to: '', text: 'oi' })).toThrow()
    expect(() => bus.publish({ from: 'cli', to: 'x', text: '' })).toThrow()
  })
})
