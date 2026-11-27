export interface MobileWorkspaceSummary {
  id: string
  name: string
}

export interface MobileApi {
  baseUrl: string
  getToken(): string | null
  setToken(token: string | null): void
  setBaseUrl(url: string): void
  register(email: string, password: string): Promise<{ token: string }>
  login(email: string, password: string): Promise<{ token: string }>
  logout(): void
  listWorkspaces(): Promise<MobileWorkspaceSummary[]>
  getWorkspace(id: string): Promise<unknown>
  getRegistry(): Promise<unknown>
  subscribe(handler: MobileEventHandler | MobileEventHandlers): EventSource | null
  sendPtyInput(nodeId: string, data: string): Promise<unknown>
}

export type MobileEventHandler = (event: MessageEvent | unknown) => void

export interface MobileEventHandlers {
  onEvent?: (event: MessageEvent) => void
  onMessage?: (event: MessageEvent) => void
  onPtyData?: (payload: { nodeId: string; data: string }) => void
  onError?: (error: unknown) => void
}

const envBase =
  (typeof import.meta !== 'undefined' && (import.meta as { env?: Record<string, string> }).env?.VITE_API_URL) ||
  ''

let baseUrl = envBase
let token: string | null = null

try {
  if (typeof localStorage !== 'undefined') {
    token = localStorage.getItem('demaestro.token')
  }
} catch {
  token = null
}

function apiUrl(path: string): string {
  return `${baseUrl}${path}`
}

function authHeaders(): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function readJson(response: Response): Promise<any> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function persistToken(next: string | null): void {
  token = next
  try {
    if (typeof localStorage !== 'undefined') {
      if (next) localStorage.setItem('demaestro.token', next)
      else localStorage.removeItem('demaestro.token')
    }
  } catch {
    // ignore storage errors
  }
}

export const mobileApi: MobileApi = {
  get baseUrl() {
    return baseUrl
  },
  set baseUrl(value: string) {
    baseUrl = value
  },
  getToken() {
    return token
  },
  setToken(next) {
    persistToken(next)
  },
  setBaseUrl(url) {
    baseUrl = url
  },
  async register(email, password) {
    const response = await fetch(apiUrl('/api/register'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    const data = await readJson(response)
    if (data?.token) persistToken(data.token)
    return data
  },
  async login(email, password) {
    const response = await fetch(apiUrl('/api/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    })
    const data = await readJson(response)
    if (data?.token) persistToken(data.token)
    return data
  },
  logout() {
    persistToken(null)
  },
  async listWorkspaces() {
    const response = await fetch(apiUrl('/api/registry'), {
      headers: { ...authHeaders(), Accept: 'application/json' }
    })
    const data = await readJson(response)
    if (Array.isArray(data)) return data
    if (Array.isArray(data?.workspaces)) {
      return data.workspaces.map((item: any) =>
        item?.workspace ? item.workspace : item
      )
    }
    if (Array.isArray(data?.items)) return data.items
    return []
  },
  async getRegistry() {
    const response = await fetch(apiUrl('/api/registry'), {
      headers: { ...authHeaders(), Accept: 'application/json' }
    })
    return readJson(response)
  },
  async getWorkspace(id) {
    const response = await fetch(apiUrl(`/api/workspace?id=${encodeURIComponent(id)}`), {
      headers: { ...authHeaders(), Accept: 'application/json' }
    })
    return readJson(response)
  },
  subscribe(handler) {
    if (typeof EventSource === 'undefined') return null
    const url = token
      ? `${apiUrl('/api/events')}?token=${encodeURIComponent(token)}`
      : apiUrl('/api/events')
    const source = new EventSource(url)
    const handlers: MobileEventHandlers =
      typeof handler === 'function' ? { onEvent: handler as MobileEventHandler as any } : handler

    const dispatch = (event: MessageEvent) => {
      handlers.onEvent?.(event)
      handlers.onMessage?.(event)
      if (event.data) {
        try {
          const parsed = JSON.parse(event.data)
          if (parsed?.type === 'pty:data' || parsed?.event === 'pty:data') {
            handlers.onPtyData?.({ nodeId: parsed.nodeId, data: parsed.data })
          }
        } catch {
          // ignore non-json payloads
        }
      }
    }

    source.onmessage = (event: MessageEvent) => dispatch(event)
    source.addEventListener('pty:data', (event: any) => {
      handlers.onPtyData?.({
        nodeId: (event as any)?.data ? safeParse((event as any).data)?.nodeId : undefined,
        data: safeParse((event as any).data)?.data
      })
      handlers.onEvent?.(event)
    })
    if (handlers.onError) source.onerror = handlers.onError as any
    return source
  },
  async sendPtyInput(nodeId, data) {
    const response = await fetch(apiUrl('/api/pty/input'), {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ nodeId, data })
    })
    return readJson(response)
  }
}

function safeParse(value: any): any {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

export const api = mobileApi
export default mobileApi
