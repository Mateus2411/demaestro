import type { CliRequest, CliResponse, ListResult, AgentSummary } from '../shared/types'
import type { PtyManager } from './pty'
import { stripAnsi, tailLines } from './buffers'

type AskRenderer = (action: string, payload: any) => Promise<any>

export class CliBridge {
  constructor(
    private pty: PtyManager,
    private askRenderer: AskRenderer,
    private appVersion: string
  ) {}

  async handle(req: CliRequest): Promise<CliResponse> {
    const cmd = String(req.command ?? '').toLowerCase()
    switch (cmd) {
      case 'version':
        return { ok: true, data: this.appVersion }

      case 'list': {
        const renderer = (await this.askRenderer('list', {})) as ListResult | any
        const ptyList = this.pty.list()
        const statusMap = new Map(ptyList.map((p: any) => [p.id, p.status]))
        const agents = Array.isArray(renderer?.agents)
          ? renderer.agents.map((a: any) => ({
              ...a,
              status: statusMap.get(a.id) ?? a.status
            }))
          : renderer?.agents
        const result = { ...(renderer ?? {}), agents }
        return { ok: true, data: result }
      }

      case 'ask': {
        const target = this.arg(req, 'target') ?? this.arg(req, 'name') ?? this.arg(req, 'agent') ?? this.arg(req, 'alvo')
        const prompt = this.arg(req, 'prompt') ?? this.arg(req, 'message') ?? this.arg(req, 'text') ?? this.arg(req, 'texto')
        if (!target) return { ok: false, error: 'missing target' }
        if (prompt === undefined || prompt === null) return { ok: false, error: 'missing prompt' }

        const renderer = await this.askRenderer('list', {})
        const agents: AgentSummary[] = Array.isArray(renderer?.agents) ? renderer.agents : []
        const resolved = this.resolveAgent(agents, String(target))
        if (!resolved.agent) return { ok: false, error: resolved.error }

        const id = resolved.agent.id
        const mark = this.pty.mark(id)
        this.pty.write(id, String(prompt) + '\r')
        const requestedWait = Number(this.arg(req, 'wait'))
        await this.pty.waitForIdle(id, Number.isFinite(requestedWait) && requestedWait > 0 ? requestedWait : 900)
        const delta = this.pty.since(id, mark)
        let out = stripAnsi(delta || '')
        // remove echoed prompt
        if (out.startsWith(String(prompt))) {
          out = out.slice(String(prompt).length)
        } else {
          const idx = out.indexOf(String(prompt))
          if (idx >= 0 && idx < 40) out = out.slice(idx + String(prompt).length)
        }
        out = out.replace(/^[\r\n]+/, '')
        return { ok: true, data: out }
      }

      case 'say': {
        const target = this.arg(req, 'target') ?? this.arg(req, 'name') ?? this.arg(req, 'agent') ?? this.arg(req, 'alvo')
        const prompt = this.arg(req, 'prompt') ?? this.arg(req, 'message') ?? this.arg(req, 'text') ?? this.arg(req, 'texto')
        if (!target) return { ok: false, error: 'missing target' }
        if (prompt === undefined || prompt === null) return { ok: false, error: 'missing prompt' }

        const renderer = await this.askRenderer('list', {})
        const agents: AgentSummary[] = Array.isArray(renderer?.agents) ? renderer.agents : []
        const resolved = this.resolveAgent(agents, String(target))
        if (!resolved.agent) return { ok: false, error: resolved.error }

        this.pty.write(resolved.agent.id, String(prompt) + '\r')
        return { ok: true, data: true }
      }

      case 'check': {
        const target = this.arg(req, 'target') ?? this.arg(req, 'name') ?? this.arg(req, 'agent') ?? this.arg(req, 'alvo')
        const lines = Number(this.arg(req, 'lines') ?? this.arg(req, 'n') ?? 200)
        if (!target) return { ok: false, error: 'missing target' }

        const renderer = await this.askRenderer('list', {})
        const agents: AgentSummary[] = Array.isArray(renderer?.agents) ? renderer.agents : []
        const resolved = this.resolveAgent(agents, String(target))
        if (!resolved.agent) return { ok: false, error: resolved.error }

        const raw = this.pty.tail(resolved.agent.id, Number.isFinite(lines) ? lines : 200)
        return { ok: true, data: stripAnsi(raw) }
      }

      case 'note': {
        const action = String(this.arg(req, 'action') ?? this.arg(req, 'subcommand') ?? 'list')
        const payload = this.arg(req, 'payload') ?? this.stripKeys(req.args, ['action', 'subcommand'])
        const res = await this.askRenderer('note', { action, payload, terminalId: req.terminalId })
        return { ok: true, data: res }
      }

      case 'portal': {
        const action = String(this.arg(req, 'action') ?? this.arg(req, 'subcommand') ?? 'list')
        const payload = this.arg(req, 'payload') ?? this.stripKeys(req.args, ['action', 'subcommand'])
        const res = await this.askRenderer('portal', { action, payload, terminalId: req.terminalId })
        return { ok: true, data: res }
      }

      case 'recall': {
        const query = String(this.arg(req, 'query') ?? this.arg(req, 'q') ?? this.arg(req, 'consulta') ?? '')
        const raw = await this.askRenderer('note', { action: 'list', payload: {}, terminalId: req.terminalId })
        const notes = this.normalizeNotes(raw)
        const q = query.toLowerCase()
        const filtered = q
          ? notes.filter((n: any) => {
              const hay = [n.title, n.name, n.stack, n.preview]
                .map((v) => String(v ?? '').toLowerCase())
                .join(' ')
              return hay.includes(q)
            })
          : notes
        const data = filtered.map((n: any) => ({
          id: n.id,
          name: n.title ?? n.name,
          stack: n.stack ?? null,
          preview: n.preview
        }))
        return { ok: true, data }
      }

      default:
        return { ok: false, error: `unknown command: ${req.command}` }
    }
  }

  private arg(req: CliRequest, key: string): unknown {
    return req.args ? req.args[key] : undefined
  }

  private stripKeys(obj: any, keys: string[]): any {
    if (!obj || typeof obj !== 'object') return obj ?? {}
    const out: any = {}
    for (const k of Object.keys(obj)) {
      if (!keys.includes(k)) out[k] = obj[k]
    }
    return out
  }

  private normalizeNotes(raw: any): any[] {
    if (Array.isArray(raw)) return raw
    if (Array.isArray(raw?.notes)) return raw.notes
    if (Array.isArray(raw?.data)) return raw.data
    if (Array.isArray(raw?.items)) return raw.items
    return []
  }

  private resolveAgent(agents: AgentSummary[], target: string): { agent?: AgentSummary; error?: string } {
    // 1. id exact
    let res = agents.filter((a) => a.id === target)
    if (res.length === 1) return { agent: res[0] }
    if (res.length > 1) return { error: `ambiguous agent "${target}": ${res.map((a) => a.id).join(', ')}` }

    // 2. name/title exact
    res = agents.filter((a) => a.name === target)
    if (res.length === 1) return { agent: res[0] }
    if (res.length > 1) return { error: `ambiguous agent "${target}": ${res.map((a) => a.name).join(', ')}` }

    // 3. name/title case-insensitive
    res = agents.filter((a) => a.name.toLowerCase() === target.toLowerCase())
    if (res.length === 1) return { agent: res[0] }
    if (res.length > 1) return { error: `ambiguous agent "${target}": ${res.map((a) => a.name).join(', ')}` }

    // 4. unique prefix of id or name
    res = agents.filter(
      (a) => a.id.startsWith(target) || a.name.toLowerCase().startsWith(target.toLowerCase())
    )
    if (res.length === 1) return { agent: res[0] }
    if (res.length > 1) return { error: `ambiguous agent "${target}": ${res.map((a) => a.name).join(', ')}` }

    const names = agents.map((a) => a.name).join(', ')
    return { error: `agent not found: "${target}"${names ? ` (available: ${names})` : ''}` }
  }
}