import { describe, it, expect } from 'vitest'
import { shouldDeliver } from '../src/renderer/src/canvas/portalRegistry'

const msg = (over: any = {}) => ({ id: 'm1', from: 'cli', to: 'web', text: 'oi', ts: 1, ...over })

describe('portal delivery', () => {
  it('delivers messages addressed to the portal', () => {
    expect(shouldDeliver('web', new Set(), msg())).toBe(true)
  })
  it('delivers subscribed channels and ignores unrelated ones', () => {
    expect(shouldDeliver('web', new Set(['geral']), msg({ to: '', channel: 'geral' }))).toBe(true)
    expect(shouldDeliver('web', new Set(['outro']), msg({ to: '', channel: 'geral' }))).toBe(false)
  })
})
