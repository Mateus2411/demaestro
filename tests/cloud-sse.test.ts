import { describe, it, expect } from 'vitest'
import { createHub } from '../server/sse.mjs'

describe('cloud sse', () => {
  it('publish chega apenas aos assinantes da conta', () => {
    const hub = createHub()
    const writes1: string[] = []
    const writes2: string[] = []
    const res1 = { write: (s: string) => { writes1.push(s); return true }, end: () => {}, on: () => {} }
    const res2 = { write: (s: string) => { writes2.push(s); return true }, end: () => {}, on: () => {} }
    hub.subscribe('acct1', res1 as any)
    hub.subscribe('acct2', res2 as any)
    hub.publish('acct1', 'message', { hello: 1 })
    expect(writes1.join('')).toContain('hello')
    expect(writes2.join('')).not.toContain('hello')
    hub.closeAll()
  })

  it('closeAll encerra', () => {
    const hub = createHub()
    let ended = 0
    const res = { write: () => true, end: () => { ended += 1 }, on: () => {} }
    hub.subscribe('acct1', res as any)
    hub.closeAll()
    expect(ended).toBe(1)
  })
})