import { describe, it, expect } from 'vitest'
import { addChannel, removeChannel } from '../src/shared/busDelivery'

describe('channel refcount', () => {
  it('subscribes once for two listeners and only unsubscribes after the last', () => {
    const refs = new Map<string, number>()
    expect(addChannel(refs, 'geral')).toBe(true)
    expect(addChannel(refs, 'geral')).toBe(false)
    expect(removeChannel(refs, 'geral')).toBe(false)
    expect(removeChannel(refs, 'geral')).toBe(true)
    expect(refs.has('geral')).toBe(false)
  })
})
