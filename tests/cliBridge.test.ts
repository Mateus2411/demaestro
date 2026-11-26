import { describe, it, expect, vi } from 'vitest'
import { CliBridge } from '../src/main/cliBridge'
import { MessageBus } from '../src/main/messageBus'
import { DEFAULT_SETTINGS } from '../src/shared/types'

function makePty(overrides: any = {}) {
  return {
    list: vi.fn().mockReturnValue([]),
    tail: vi.fn().mockReturnValue(''),
    mark: vi.fn().mockReturnValue(0),
    since: vi.fn().mockReturnValue(''),
    waitForIdle: vi.fn().mockResolvedValue(''),
    write: vi.fn(),
    ...overrides
  }
}

const baseReq = (command: string, args: any = {}, terminalId = 'term-self') => ({
  token: 'tok',
  terminalId,
  command,
  args
})

describe('CliBridge', () => {
  it('list combines renderer and pty', async () => {
    const pty = makePty({ list: vi.fn().mockReturnValue([{ id: 't1', status: 'idle' }]) })
    const askRenderer = vi.fn().mockResolvedValue({
      agents: [{ id: 't1', name: 'A', status: 'starting', preset: 'shell' }],
      notes: [],
      portals: []
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('list'))
    expect(res.ok).toBe(true)
    expect(askRenderer).toHaveBeenCalledWith('list', {})
    expect((res.data as any).agents[0].status).toBe('idle')
  })

  it('ask with nonexistent target returns error', async () => {
    const pty = makePty()
    const askRenderer = vi.fn().mockResolvedValue({ agents: [], notes: [], portals: [] })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('ask', { target: 'nope', prompt: 'hi' }))
    expect(res.ok).toBe(false)
    expect(res.error).toContain('not found')
  })

  it('check returns tail', async () => {
    const pty = makePty({
      list: vi.fn().mockReturnValue([{ id: 't1', status: 'idle' }]),
      tail: vi.fn().mockReturnValue('line1\nline2')
    })
    const askRenderer = vi.fn().mockResolvedValue({
      agents: [{ id: 't1', name: 'B', status: 'idle', preset: 'shell' }],
      notes: [],
      portals: []
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('check', { target: 'B' }))
    expect(res.ok).toBe(true)
    expect(res.data).toBe('line1\nline2')
  })

  it('note is forwarded to renderer', async () => {
    const pty = makePty()
    const askRenderer = vi.fn().mockResolvedValue({ ok: true })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('note', { action: 'create', payload: { title: 'hi' } }))
    expect(res.ok).toBe(true)
    expect(askRenderer).toHaveBeenCalledWith('note', {
      action: 'create',
      payload: { title: 'hi' },
      terminalId: 'term-self'
    })
  })

  it('say writes without waiting', async () => {
    const pty = makePty({ list: vi.fn().mockReturnValue([{ id: 't1', status: 'idle' }]) })
    const askRenderer = vi.fn().mockResolvedValue({
      agents: [{ id: 't1', name: 'B', status: 'idle', preset: 'shell' }],
      notes: [],
      portals: []
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('say', { target: 'B', prompt: 'hello' }))
    expect(res.ok).toBe(true)
    expect(pty.write).toHaveBeenCalledWith('t1', 'hello\r')
    expect(pty.waitForIdle).not.toHaveBeenCalled()
  })

  it('recall filters notes', async () => {
    const pty = makePty()
    const askRenderer = vi.fn().mockImplementation((action: string) => {
      if (action === 'note') {
        return Promise.resolve([
          { id: 'n1', title: 'Foo', stack: 'Misc', preview: 'bar content' },
          { id: 'n2', title: 'Baz', stack: 'Misc', preview: 'nothing' }
        ])
      }
      return Promise.resolve({ agents: [], notes: [], portals: [] })
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('recall', { query: 'foo' }))
    expect(res.ok).toBe(true)
    const data = res.data as any[]
    expect(data).toHaveLength(1)
    expect(data[0].name).toBe('Foo')
  })

  it('recall empty query returns all', async () => {
    const pty = makePty()
    const askRenderer = vi.fn().mockImplementation((action: string) => {
      if (action === 'note') {
        return Promise.resolve([
          { id: 'n1', title: 'Foo', stack: 'Misc', preview: 'bar' },
          { id: 'n2', title: 'Baz', stack: 'Misc', preview: 'qux' }
        ])
      }
      return Promise.resolve({ agents: [], notes: [], portals: [] })
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('recall', { query: '' }))
    expect((res.data as any[]).length).toBe(2)
  })

  it('send writes to a terminal and records the message', async () => {
    const pty = makePty({ list: vi.fn().mockReturnValue([{ id: 't1', status: 'idle' }]) })
    const askRenderer = vi.fn().mockResolvedValue({ agents: [{ id: 't1', name: 'A', status: 'idle', preset: 'shell' }], portals: [] })
    const bus = new MessageBus()
    const res = await new CliBridge(pty as any, askRenderer, '1.0.0', bus).handle(baseReq('send', { target: 'A', text: 'oi' }, 'self'))
    expect(res.ok).toBe(true)
    expect(pty.write).toHaveBeenCalledWith('t1', 'oi\r')
    expect(bus.inbox('t1')[0].text).toBe('oi')
  })

  it('disabled bus rejects send', async () => {
    const res = await new CliBridge(makePty() as any, vi.fn().mockResolvedValue({ agents: [], portals: [] }), '1.0.0', new MessageBus(), () => ({ ...DEFAULT_SETTINGS, busEnabled: false })).handle(baseReq('send', { target: 'x', text: 'oi' }))
    expect(res.ok).toBe(false)
    expect(res.error).toMatch(/desabilitado|disabled/i)
  })

  it('reply targets the original sender', async () => {
    const bus = new MessageBus()
    const msg = bus.publish({ from: 'web', to: 'self', text: 'pergunta' })
    const res = await new CliBridge(makePty() as any, vi.fn().mockResolvedValue({ agents: [], portals: [] }), '1.0.0', bus).handle(baseReq('reply', { id: msg.id, text: 'resposta' }))
    expect(res.ok).toBe(true)
    expect(bus.inbox('web')[0].text).toBe('resposta')
  })

  it('inbox wait returns empty at timeout', async () => {
    const bus = new MessageBus()
    const res = await new CliBridge(makePty() as any, vi.fn().mockResolvedValue({ agents: [], portals: [] }), '1.0.0', bus).handle(baseReq('inbox', { target: 'self', wait: 300 }))
    expect(res.ok).toBe(true)
    expect(res.data).toEqual([])
  })

  it('inbox uses the configured reply timeout when wait is omitted', async () => {
    const bus = new MessageBus()
    const settings = { ...DEFAULT_SETTINGS, busReplyTimeout: 250 }
    const started = Date.now()
    const bridge = new CliBridge(makePty() as any, vi.fn().mockResolvedValue({ agents: [], portals: [] }), '1.0.0', bus, () => settings)
    const res = await bridge.handle(baseReq('inbox', { target: 'self' }))
    expect(res.ok).toBe(true)
    expect(Date.now() - started).toBeGreaterThanOrEqual(200)
  })
})