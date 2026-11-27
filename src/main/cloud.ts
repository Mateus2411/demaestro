import http from 'node:http'
import https from 'node:https'

export type CloudStatus = 'offline' | 'connecting' | 'connected' | 'reconnecting'
export type CloudKind = 'workspace' | 'registry' | 'settings'
export type PtyDirection = 'input' | 'output'
export interface RemotePtyEvent { id: string; data: string }

export interface CloudTransport {
  request(method: string, path: string, body?: unknown, token?: string): Promise<any>
  stream(
    path: string,
    token: string,
    onEvent: (event: string, data: any) => void,
    onError: (error: Error) => void
  ): { close(): void }
}

export interface CloudClientOptions {
  transport?: CloudTransport
  sleep?: (ms: number) => Promise<void>
}

const PATHS: Record<CloudKind, string> = {
  workspace: '/api/workspace',
  registry: '/api/registry',
  settings: '/api/settings'
}

function defaultFetch(): typeof globalThis.fetch {
  return (...args: Parameters<typeof globalThis.fetch>) => globalThis.fetch(...args)
}

function nodeTransport(): CloudTransport {
  return {
    async request(method, path, body, token) {
      const base = (globalThis as any).__DEMAESTRO_CLOUD_URL__ as string | undefined
      const url = `${(base ?? '').replace(/\/$/, '')}${path}`
      const response = await defaultFetch()(url, {
        method,
        headers: {
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(token ? { authorization: `Bearer ${token}` } : {})
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
      })
      if (!response.ok) throw new Error(`nuvem: HTTP ${response.status}`)
      return response.json().catch(() => null)
    },
    stream(path, token, onEvent, onError) {
      const base = (globalThis as any).__DEMAESTRO_CLOUD_URL__ as string | undefined
      const url = new URL(`${(base ?? '').replace(/\/$/, '')}${path}`)
      const driver = url.protocol === 'https:' ? https : http
      const req = driver.get(url, {
        headers: { authorization: `Bearer ${token}`, accept: 'text/event-stream' }
      }, (res) => {
        if (res.statusCode !== 200) {
          onError(new Error(`nuvem: SSE HTTP ${res.statusCode}`))
          res.resume()
          return
        }
        res.setEncoding('utf8')
        let buffer = ''
        res.on('data', (chunk: string) => {
          buffer += chunk
          let idx = buffer.indexOf('\n\n')
          while (idx >= 0) {
            const frame = buffer.slice(0, idx)
            buffer = buffer.slice(idx + 2)
            let event = 'message'
            let data = ''
            for (const line of frame.split('\n')) {
              if (line.startsWith('event:')) event = line.slice(6).trim()
              else if (line.startsWith('data:')) data += line.slice(5).trim()
            }
            if (data) {
              try { onEvent(event, JSON.parse(data)) } catch { /* ignora evento inválido */ }
            }
            idx = buffer.indexOf('\n\n')
          }
        })
        res.on('error', onError)
      })
      req.on('error', onError)
      return { close: () => req.destroy() }
    }
  }
}

export class CloudClient {
  private transport: CloudTransport
  private sleep: (ms: number) => Promise<void>
  private url = ''
  private token = ''
  private status: CloudStatus = 'offline'
  private stream: { close(): void } | null = null
  private queue: Array<{ kind: CloudKind; value: unknown }> = []
  private ptyListeners = new Set<(e: RemotePtyEvent) => void>()
  private statusListeners = new Set<(s: CloudStatus) => void>()
  private reconnecting = false
  private attempts = 0

  constructor(options: CloudClientOptions = {}) {
    this.transport = options.transport ?? nodeTransport()
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
  }

  getState(): CloudStatus {
    return this.status
  }

  onRemotePty(cb: (e: RemotePtyEvent) => void): () => void {
    this.ptyListeners.add(cb)
    return () => this.ptyListeners.delete(cb)
  }

  onStatus(cb: (s: CloudStatus) => void): () => void {
    this.statusListeners.add(cb)
    return () => this.statusListeners.delete(cb)
  }

  private setStatus(next: CloudStatus): void {
    this.status = next
    for (const cb of this.statusListeners) cb(next)
  }

  async connect(input: { url: string; token: string }): Promise<void> {
    const url = typeof input?.url === 'string' ? input.url.trim().replace(/\/$/, '') : ''
    const token = typeof input?.token === 'string' ? input.token.trim() : ''
    if (!url || !/^https?:\/\//i.test(url)) throw new Error('URL da nuvem inválida')
    if (!token) throw new Error('Token da nuvem ausente')
    this.url = url
    this.token = token
    ;(globalThis as any).__DEMAESTRO_CLOUD_URL__ = url
    this.attempts = 0
    this.openStream()
    this.setStatus('connected')
    await this.flush()
  }

  private openStream(): void {
    this.stream?.close()
    this.stream = this.transport.stream('/api/events', this.token, (event, data) => {
      if (event === 'pty:input' && data && typeof data.nodeId === 'string') {
        const payload: RemotePtyEvent = { id: data.nodeId, data: String(data.data ?? '') }
        for (const cb of this.ptyListeners) cb(payload)
      }
    }, () => {
      void this.reconnect()
    })
  }

  private async reconnect(): Promise<void> {
    if (this.reconnecting || !this.token) return
    this.reconnecting = true
    this.stream?.close()
    this.stream = null
    this.setStatus('reconnecting')
    while (this.token) {
      const delay = Math.min(30000, 500 * 2 ** this.attempts) + Math.floor(Math.random() * 250)
      this.attempts += 1
      await this.sleep(delay)
      if (!this.token) break
      try {
        this.openStream()
        this.setStatus('connected')
        await this.flush()
        break
      } catch {
        /* tenta novamente */
      }
    }
    this.reconnecting = false
  }

  disconnect(): void {
    this.token = ''
    this.url = ''
    this.stream?.close()
    this.stream = null
    this.attempts = 0
    this.setStatus('offline')
  }

  async push(kind: CloudKind, value: unknown): Promise<void> {
    if (!this.token) {
      this.queue.push({ kind, value })
      return
    }
    await this.transport.request('PUT', PATHS[kind], value, this.token)
  }

  async pull(kind: CloudKind): Promise<any> {
    if (!this.token) return null
    return this.transport.request('GET', PATHS[kind], undefined, this.token)
  }

  async publishPty(nodeId: string, data: string, direction: PtyDirection): Promise<void> {
    if (!this.token || !nodeId) return
    const path = direction === 'input' ? '/api/pty/input' : '/api/pty/output'
    await this.transport.request('POST', path, { nodeId, data }, this.token)
  }

  private async flush(): Promise<void> {
    const pending = this.queue.splice(0)
    for (const item of pending) {
      try { await this.transport.request('PUT', PATHS[item.kind], item.value, this.token) } catch { /* descarta */ }
    }
  }
}
