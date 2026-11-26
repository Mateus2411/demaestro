import { describe, it, expect } from 'vitest'
import { portals } from '../src/renderer/src/canvas/portalRegistry'
import type { BusMessage } from '../src/shared/types'

const msg: BusMessage = { id: 'm1', from: 'cli', to: '', channel: 'geral', text: 'oi', ts: 1 }

function register(id: string, origin: string, seen: string[]) {
  portals.register(id, {
    reload() {}, focus() {}, getUrl: () => origin, loadUrl() {},
    accepts: () => true,
    postMessage: () => { seen.push(id) },
    getOrigin: () => origin
  })
}

describe('portal delivery origin gate', () => {
  it('delivers only to portals whose current origin is allowed', async () => {
    const seen: string[] = []
    register('permitido', 'https://ok.test/', seen)
    register('bloqueado', 'https://evil.test/', seen)
    await portals.deliver(msg, async (origin) => origin === 'https://ok.test')
    expect(seen).toEqual(['permitido'])
    portals.unregister('permitido')
    portals.unregister('bloqueado')
  })
})
