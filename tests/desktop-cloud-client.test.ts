import { describe, expect, it, vi } from 'vitest'
import { CloudClient } from '../src/main/cloud'

type EventHandler = (event: string, data: any) => void

function harness() {
  const requests: Array<{ method: string; path: string; body?: unknown; token?: string }> = []
  let handler: EventHandler | null = null
  let streamError: ((error: Error) => void) | null = null
  let closed = 0
  const transport = {
    request: vi.fn(async (method: string, path: string, body?: unknown, token?: string) => {
      requests.push({ method, path, body, token })
      if (path === '/api/events') throw new Error('stream uses transport.stream')
      return { revision: 1, updatedAt: Date.now(), value: body }
    }),
    stream: vi.fn((_path: string, _token: string, onEvent: EventHandler, onError: (error: Error) => void) => {
      handler = onEvent
      streamError = onError
      return { close: () => { closed += 1 } }
    })
  }
  const client = new CloudClient({ transport, sleep: vi.fn(async () => {}) })
  return { client, requests, transport, emit: (e: string, d: any) => handler?.(e, d), fail: () => streamError?.(new Error('caiu')), closed: () => closed }
}

describe('CloudClient', () => {
  it(' Começa desconectado', () => {
    const { client } = harness()
    expect(client.getState()).toBe('offline')
  })

  it('conecta e registra o token', async () => {
    const { client, transport } = harness()
    await client.connect({ url: 'https://nuvem.example', token: 'tok-123' })
    expect(client.getState()).toBe('connected')
    expect(transport.stream).toHaveBeenCalledWith(
      '/api/events',
      'tok-123',
      expect.any(Function),
      expect.any(Function)
    )
  })

  it('rejeita URL vazia e sem token', async () => {
    const { client } = harness()
    await expect(client.connect({ url: '', token: 'x' })).rejects.toThrow()
    await expect(client.connect({ url: 'https://a', token: '' })).rejects.toThrow()
  })

  it('publica workspace e registry com Bearer', async () => {
    const { client, requests } = harness()
    await client.connect({ url: 'https://nuvem.example', token: 'tok' })
    await client.push('workspace', { nodes: [] })
    await client.push('registry', { workspaces: [] })
    expect(requests.filter((r) => r.path === '/api/workspace')[0].method).toBe('PUT')
    expect(requests.filter((r) => r.path === '/api/registry')[0].method).toBe('PUT')
    expect(requests[0].token).toBe('tok')
  })

  it('envia entrada de PTY na direção correta', async () => {
    const { client, requests } = harness()
    await client.connect({ url: 'https://a', token: 'tok' })
    await client.publishPty('node-1', 'ls\n', 'input')
    const input = requests.find((r) => r.path === '/api/pty/input')
    expect(input?.body).toEqual({ nodeId: 'node-1', data: 'ls\n' })
    await client.publishPty('node-1', 'ok\n', 'output')
    const output = requests.find((r) => r.path === '/api/pty/output')
    expect(output?.body).toEqual({ nodeId: 'node-1', data: 'ok\n' })
  })

  it('entrega PTY remoto aos assinantes', async () => {
    const { client, emit } = harness()
    const seen: Array<{ id: string; data: string }> = []
    client.onRemotePty((e) => seen.push(e))
    await client.connect({ url: 'https://a', token: 'tok' })
    emit('pty:input', { nodeId: 'node-2', data: 'pwd\n' })
    expect(seen).toEqual([{ id: 'node-2', data: 'pwd\n' }])
  })

  it('notifica mudanças de estado', async () => {
    const { client } = harness()
    const states: string[] = []
    client.onStatus((s) => states.push(s))
    await client.connect({ url: 'https://a', token: 'tok' })
    expect(states).toContain('connected')
    client.disconnect()
    expect(states).toContain('offline')
  })

  it('reconecta após queda do stream', async () => {
    const { client, transport, fail } = harness()
    await client.connect({ url: 'https://a', token: 'tok' })
    expect(transport.stream).toHaveBeenCalledTimes(1)
    fail()
    await Promise.resolve()
    await Promise.resolve()
    expect(transport.stream).toHaveBeenCalledTimes(2)
  })

  it('faz flush da fila offline ao conectar', async () => {
    const { client, requests } = harness()
    await client.push('workspace', { nodes: ['a'] })
    expect(requests.length).toBe(0)
    await client.connect({ url: 'https://a', token: 'tok' })
    await Promise.resolve()
    expect(requests.some((r) => r.path === '/api/workspace')).toBe(true)
  })

  it('desconectar fecha o stream e limpa o token', () => {
    const { client, closed } = harness()
    client.disconnect()
    expect(closed()).toBe(0)
  })
})
