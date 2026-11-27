import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mobileApi } from '../mobile/src/api'

function jsonResponse(value: unknown) {
  return { ok: true, text: async () => JSON.stringify(value) } as any
}

describe('mobile api', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mobileApi.setBaseUrl('')
    mobileApi.setToken(null)
  })

  it('login envia POST para /api/login com credenciais', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ token: 'tok-1' }))
    vi.stubGlobal('fetch', fetchMock)
    const result = await mobileApi.login('a@b.com', 'secret')
    expect(result.token).toBe('tok-1')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/login',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'Content-Type': 'application/json' })
      })
    )
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body).toEqual({ email: 'a@b.com', password: 'secret' })
  })

  it('listWorkspaces usa Bearer e parseia registry', async () => {
    mobileApi.setToken('tok-1')
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ workspaces: [{ workspace: { id: 'w1', name: 'Principal' } }] })
    )
    vi.stubGlobal('fetch', fetchMock)
    const list = await mobileApi.listWorkspaces()
    expect(list).toEqual([{ id: 'w1', name: 'Principal' }])
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/registry',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer tok-1' }) })
    )
  })

  it('getWorkspace chama /api/workspace com id', async () => {
    mobileApi.setToken('tok-1')
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: 'w1', name: 'Principal' }))
    vi.stubGlobal('fetch', fetchMock)
    const ws = await mobileApi.getWorkspace('w1')
    expect(ws).toMatchObject({ id: 'w1' })
    expect(fetchMock.mock.calls[0][0]).toContain('/api/workspace')
  })

  it('sendPtyInput envia nodeId e data com Bearer', async () => {
    mobileApi.setToken('tok-1')
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)
    await mobileApi.sendPtyInput('node-1', 'ls\n')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/pty/input',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer tok-1' })
      })
    )
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body).toEqual({ nodeId: 'node-1', data: 'ls\n' })
  })

  it('subscribe cria EventSource para /api/events', async () => {
    class FakeEventSource {
      onmessage: any = null
      onerror: any = null
      addEventListener = vi.fn()
      close = vi.fn()
      constructor(public url: string) {}
    }
    vi.stubGlobal('EventSource', FakeEventSource as any)
    const source = mobileApi.subscribe(() => undefined) as any
    expect(source).not.toBeNull()
    expect(source.url).toContain('/api/events')
  })
})
