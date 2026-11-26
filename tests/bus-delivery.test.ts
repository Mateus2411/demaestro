import { describe, it, expect } from 'vitest'
import { shouldNotifyPage } from '../src/shared/busDelivery'
import type { BusMessage } from '../src/shared/types'

const msg = (over: Partial<BusMessage> = {}): BusMessage => ({
  id: 'm1', from: 'cli', to: '', text: 'oi', ts: 1, ...over
})

describe('webview notification', () => {
  it('delivers a direct reply even when the page filters by channel', () => {
    expect(shouldNotifyPage(msg({ to: 'web', from: 'term' }), 'web', 'geral', new Set(['geral']))).toBe(true)
  })

  it('delivers subscribed channel messages', () => {
    expect(shouldNotifyPage(msg({ channel: 'geral' }), 'web', 'geral', new Set(['geral']))).toBe(true)
  })

  it('ignores messages addressed to another page or channel', () => {
    expect(shouldNotifyPage(msg({ to: 'outro' }), 'web', undefined, new Set())).toBe(false)
    expect(shouldNotifyPage(msg({ channel: 'outro' }), 'web', 'geral', new Set(['geral']))).toBe(false)
  })
})
