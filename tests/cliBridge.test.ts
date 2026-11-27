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

  it('ask reports a busy spinner instead of returning empty', async () => {
    const pty = makePty({
      list: vi.fn().mockReturnValue([{ id: 't1', status: 'running' }]),
      mark: vi.fn().mockReturnValue(0),
      since: vi.fn().mockReturnValue('Responda apenas com: hello world'),
      waitForIdle: vi.fn().mockResolvedValue('')
    })
    const askRenderer = vi.fn().mockResolvedValue({
      agents: [{ id: 't1', name: 'B', status: 'running', preset: 'opencode' }], notes: [], portals: []
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('ask', { target: 'B', prompt: 'Responda apenas com: hello world' }))
    expect(res.ok).toBe(false)
    expect(res.error).toMatch(/ocupado/i)
    expect(res.error).toContain('interrupt')
  })

  it('ask publishes the captured answer to the caller inbox', async () => {
    const bus = new MessageBus()
    const pty = makePty({
      list: vi.fn().mockReturnValue([{ id: 't1', status: 'idle' }]),
      since: vi.fn().mockReturnValue('hello world')
    })
    const askRenderer = vi.fn().mockResolvedValue({
      agents: [{ id: 't1', name: 'B', status: 'idle', preset: 'opencode' }], notes: [], portals: []
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0', bus)
    const res = await bridge.handle(baseReq('ask', { target: 'B', prompt: 'oi' }))
    expect(res.ok).toBe(true)
    expect(bus.inbox('term-self')).toEqual([
      expect.objectContaining({ from: 't1', to: 'term-self', text: 'hello world' })
    ])
  })

  it('ask --interrupt stops the target before typing', async () => {
    const pty = makePty({
      list: vi.fn().mockReturnValue([{ id: 't1', status: 'idle' }]),
      interrupt: vi.fn().mockReturnValue(true),
      since: vi.fn().mockReturnValue('hello world')
    })
    const askRenderer = vi.fn().mockResolvedValue({
      agents: [{ id: 't1', name: 'B', status: 'idle', preset: 'opencode' }], notes: [], portals: []
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('ask', { target: 'B', prompt: 'oi', interrupt: true }))
    expect(res.ok).toBe(true)
    expect(pty.interrupt).toHaveBeenCalledWith('t1')
    expect(pty.write).toHaveBeenCalledWith('t1', 'oi\r')
  })

  it('rename resolves the target and asks the renderer to apply it', async () => {
    const askRenderer = vi.fn(async (action: string) => {
      if (action === 'list') return {
        agents: [{ id: 't1', name: 'B', status: 'idle', preset: 'opencode' }], notes: [], portals: []
      }
      return { id: 't1', type: 'terminal', title: 'Orquestrador', previousTitle: 'B' }
    })
    const bridge = new CliBridge(makePty() as any, askRenderer as any, '1.0.0')
    const res = await bridge.handle(baseReq('rename', { target: 'B', name: 'Orquestrador' }))
    expect(res.ok).toBe(true)
    expect(res.data).toEqual({ id: 't1', type: 'terminal', title: 'Orquestrador', previousTitle: 'B' })
    expect(askRenderer).toHaveBeenCalledWith('node', {
      action: 'rename',
      terminalId: 'term-self',
      payload: { target: 't1', name: 'Orquestrador' }
    })
  })

  it('rename @me uses the calling terminal and rejects an empty caller', async () => {
    const askRenderer = vi.fn(async (action: string) => {
      if (action === 'list') return {
        agents: [{ id: 'term-self', name: 'Eu', status: 'idle', preset: 'shell' }], notes: [], portals: []
      }
      return { id: 'term-self', title: 'Searcher' }
    })
    const bridge = new CliBridge(makePty() as any, askRenderer as any, '1.0.0')
    const res = await bridge.handle(baseReq('rename', { target: '@me', name: 'Searcher' }))
    expect(res.ok).toBe(true)
    expect(askRenderer).toHaveBeenCalledWith('node', {
      action: 'rename', terminalId: 'term-self',
      payload: { target: 'term-self', name: 'Searcher' }
    })
    const outside = new CliBridge(makePty() as any, askRenderer as any, '1.0.0')
    const bad = await outside.handle(baseReq('rename', { target: 'me', name: 'Searcher' }, ''))
    expect(bad.ok).toBe(false)
    expect(bad.error).toMatch(/terminal/i)
  })

  it('rename rejects a missing name and surfaces renderer errors', async () => {
    const askRenderer = vi.fn(async () => ({
      agents: [{ id: 't1', name: 'B', status: 'idle', preset: 'shell' }], notes: [], portals: []
    }))
    const bridge = new CliBridge(makePty() as any, askRenderer as any, '1.0.0')
    const missing = await bridge.handle(baseReq('rename', { target: 'B' }))
    expect(missing.ok).toBe(false)
    expect(missing.error).toMatch(/nome/i)

    const failing = vi.fn(async (action: string) => {
      if (action === 'list') return {
        agents: [{ id: 't1', name: 'B', status: 'idle', preset: 'shell' }], notes: [], portals: []
      }
      throw new Error('nome inválido')
    })
    const failingBridge = new CliBridge(makePty() as any, failing as any, '1.0.0')
    const res = await failingBridge.handle(baseReq('rename', { target: 'B', name: 'X' }))
    expect(res.ok).toBe(false)
    expect(res.error).toMatch(/nome inválido/)
  })

  it('interrupt resolves an agent and sends Ctrl+C', async () => {
    const pty = makePty({
      list: vi.fn().mockReturnValue([{ id: '475db1dc-1234', status: 'running' }]),
      interrupt: vi.fn().mockReturnValue(true)
    })
    const askRenderer = vi.fn().mockResolvedValue({
      agents: [{ id: '475db1dc-1234', name: 'Outro', status: 'running', preset: 'opencode' }],
      notes: [], portals: []
    })
    const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
    const res = await bridge.handle(baseReq('interrupt', { target: '475d' }))
    expect(res.ok).toBe(true)
    expect(pty.interrupt).toHaveBeenCalledWith('475db1dc-1234')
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

  describe('page', () => {
    const pagePortal = { id: 'p1', name: 'Docs', url: 'https://example.com' }
    const askRenderer = () => vi.fn().mockResolvedValue({ agents: [], notes: [], portals: [pagePortal] })

    it('resolves the portal by name and runs a page action', async () => {
      const controller = { run: vi.fn().mockResolvedValue({ ok: true }) }
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, controller as any)
      const res = await bridge.handle(baseReq('page', { action: 'snapshot', target: 'Docs' }))
      expect(res.ok).toBe(true)
      expect(controller.run).toHaveBeenCalledWith(
        pagePortal,
        expect.objectContaining({ action: 'snapshot', portalId: 'p1' })
      )
    })

    it('lists portals without a controller', async () => {
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0')
      const res = await bridge.handle(baseReq('page', { action: 'list' }))
      expect(res.ok).toBe(true)
      expect(res.data).toEqual([pagePortal])
    })

    it('rejects unknown page actions', async () => {
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0')
      const res = await bridge.handle(baseReq('page', { action: 'eval', target: 'Docs' }))
      expect(res.ok).toBe(false)
      expect(res.error).toMatch(/inválid/i)
    })

    it('rejects page actions when disabled', async () => {
      const settings = { ...DEFAULT_SETTINGS, pageControlEnabled: false }
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0', new MessageBus(), () => settings)
      const res = await bridge.handle(baseReq('page', { action: 'snapshot', target: 'Docs' }))
      expect(res.ok).toBe(false)
      expect(res.error).toMatch(/desabilitad/i)
    })

    it('reports controller errors in Portuguese', async () => {
      const controller = { run: vi.fn().mockRejectedValue(new Error('origem não permitida')) }
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, controller as any)
      const res = await bridge.handle(baseReq('page', { action: 'snapshot', target: 'Docs' }))
      expect(res.ok).toBe(false)
      expect(res.error).toContain('origem não permitida')
    })

    it('requires an explicit portal target', async () => {
      const controller = { run: vi.fn().mockResolvedValue({ ok: true }) }
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, controller as any)
      const res = await bridge.handle(baseReq('page', { action: 'click', selector: '#ok' }))
      expect(res.ok).toBe(false)
      expect(res.error).toMatch(/portal ausente/i)
      expect(controller.run).not.toHaveBeenCalled()
    })

    it('reports an action error as failure', async () => {
      const controller = { run: vi.fn().mockResolvedValue({ result: { error: 'elemento não encontrado' } }) }
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, controller as any)
      const res = await bridge.handle(baseReq('page', { action: 'click', target: 'Docs', selector: '#ok' }))
      expect(res.ok).toBe(false)
      expect(res.error).toContain('elemento não encontrado')
    })
  })

  describe('obsidian', () => {
    const makeVault = (overrides: any = {}) => ({
      status: vi.fn().mockReturnValue({ connected: true }),
      resolveRoot: vi.fn().mockImplementation((value: string) => value ? value : null),
      list: vi.fn().mockReturnValue([]),
      read: vi.fn().mockReturnValue('conteúdo da nota'),
      write: vi.fn(),
      search: vi.fn().mockReturnValue([]),
      open: vi.fn().mockImplementation((value?: string) => `obsidian://open?file=${value || ''}`),
      ...overrides
    })
    const askRenderer = () => vi.fn().mockResolvedValue({ ok: true })

    it('reports vault status through the service', async () => {
      const vault = makeVault()
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, undefined, vault as any)
      const res = await bridge.handle(baseReq('obsidian', { action: 'status' }))
      expect(res.ok).toBe(true)
      expect(res.data).toEqual({ connected: true })
      expect(vault.status).toHaveBeenCalled()
    })

    it('reports obsidian indisponível when the service is missing', async () => {
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0')
      const res = await bridge.handle(baseReq('obsidian', { action: 'read', target: 'Nota.md' }))
      expect(res.ok).toBe(false)
      expect(res.error).toMatch(/obsidian indisponível/i)
    })

    it('rejects path traversal on write', async () => {
      const vault = makeVault()
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, undefined, vault as any)
      const res = await bridge.handle(baseReq('obsidian', { action: 'write', target: '../x.md', content: 'a' }))
      expect(res.ok).toBe(false)
      expect(vault.write).not.toHaveBeenCalled()
    })

    it('creates a note file and asks the renderer to attach it', async () => {
      const vault = makeVault()
      const ask = askRenderer()
      const bridge = new CliBridge(makePty() as any, ask, '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, undefined, vault as any)
      const res = await bridge.handle(baseReq('obsidian', { action: 'create', title: 'Spec', content: 'texto' }))
      expect(res.ok).toBe(true)
      expect(vault.write).toHaveBeenCalledWith('Spec.md', 'texto')
      expect(ask).toHaveBeenCalledWith('vault', {
        action: 'attach', terminalId: 'term-self',
        payload: { path: 'Spec.md', title: 'Spec', content: 'texto' }
      })
    })

    it('connects only to an existing vault directory', async () => {
      const vault = makeVault({ resolveRoot: vi.fn().mockReturnValue(null) })
      const ask = askRenderer()
      const bridge = new CliBridge(makePty() as any, ask, '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, undefined, vault as any)
      const bad = await bridge.handle(baseReq('obsidian', { action: 'connect', path: 'C:\\nao-existe' }))
      expect(bad.ok).toBe(false)
      expect(ask).not.toHaveBeenCalledWith('vault', expect.anything())

      const goodVault = makeVault()
      const goodAsk = askRenderer()
      const goodBridge = new CliBridge(makePty() as any, goodAsk, '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, undefined, goodVault as any)
      const good = await goodBridge.handle(baseReq('obsidian', { action: 'connect', path: 'C:\\Notas' }))
      expect(good.ok).toBe(true)
      expect(goodAsk).toHaveBeenCalledWith('vault', {
        action: 'connect', terminalId: 'term-self', payload: { path: 'C:\\Notas' }
      })
    })

    it('reads, lists and searches notes through the vault', async () => {
      const vault = makeVault()
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, undefined, vault as any)
      expect((await bridge.handle(baseReq('obsidian', { action: 'read', target: 'Nota.md' }))).data).toBe('conteúdo da nota')
      expect(vault.read).toHaveBeenCalledWith('Nota.md')
      expect((await bridge.handle(baseReq('obsidian', { action: 'list' }))).data).toEqual([])
      expect((await bridge.handle(baseReq('obsidian', { action: 'search', query: 'plano' }))).data).toEqual([])
      expect(vault.search).toHaveBeenCalledWith('plano')
    })

    it('imports notes through the renderer', async () => {
      const notes = [{ path: 'Nota.md', title: 'Nota' }]
      const vault = makeVault({ list: vi.fn().mockReturnValue(notes) })
      const ask = askRenderer()
      const bridge = new CliBridge(makePty() as any, ask, '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, undefined, vault as any)
      const res = await bridge.handle(baseReq('obsidian', { action: 'import' }))
      expect(res.ok).toBe(true)
      expect(ask).toHaveBeenCalledWith('vault', {
        action: 'import', terminalId: 'term-self', payload: { notes }
      })
    })

    it('opens a note through the vault service', async () => {
      const vault = makeVault()
      const bridge = new CliBridge(makePty() as any, askRenderer(), '1.0.0', new MessageBus(), () => DEFAULT_SETTINGS, undefined, vault as any)
      const res = await bridge.handle(baseReq('obsidian', { action: 'open', target: 'Nota.md' }))
      expect(res.ok).toBe(true)
      expect(res.data).toBe('obsidian://open?file=Nota.md')
      expect(vault.open).toHaveBeenCalledWith('Nota.md')
    })
  })
})