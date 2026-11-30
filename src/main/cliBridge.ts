import type { AppSettings, CliRequest, CliResponse, ListResult, AgentSummary, PortalSummary } from '../shared/types'
import { DEFAULT_SETTINGS } from '../shared/types'
import type { PtyManager } from './pty'
import { stripAnsi, tailLines } from './buffers'
import { MessageBus } from './messageBus'
import type { PageController } from './pageController'
import type { ObsidianVault } from './obsidian'
import { normalizePageAction } from '../shared/pageActions'
import { normalizeNodeTitle } from '../shared/nodeNames'
import { isSafeVaultPath, vaultNotePath } from '../shared/obsidian'
import { buildFlow } from './flows'
import { detectAgents } from './agents'
import { buildAgentIdentity, buildAwarenessBriefing, buildEnvironmentContext } from '../shared/agentAwareness'
import type { Updater } from './updater'

type AskRenderer = (action: string, payload: any) => Promise<any>

const ASK_RELAY_LIMIT = 4000

export class CliBridge {
  constructor(
    private pty: PtyManager,
    private askRenderer: AskRenderer,
    private appVersion: string,
    private bus: MessageBus = new MessageBus(),
    private getSettings: () => AppSettings = () => DEFAULT_SETTINGS,
    private pageController?: PageController,
    private obsidian?: ObsidianVault,
    private updater?: Updater
  ) {}

  async handle(req: CliRequest): Promise<CliResponse> {
    const cmd = String(req.command ?? '').toLowerCase()
    switch (cmd) {
      case 'version':
        return { ok: true, data: this.appVersion }

      case 'flow': {
        const description = String(this.arg(req, 'description') ?? this.arg(req, 'text') ?? '').trim()
        return { ok: true, data: buildFlow(description) }
      }

      case 'agents': {
        const agents = await detectAgents({ cache: false })
        return { ok: true, data: agents }
      }

      case 'self': {
        const snapshot = await this.askRenderer('context', { terminalId: String(req.terminalId ?? '') })
        const target = String(this.arg(req, 'target') ?? req.terminalId ?? '')
        return { ok: true, data: buildAgentIdentity({ terminalId: target, workspace: snapshot.workspace, agents: snapshot.agents ?? [] }) }
      }

      case 'context': {
        const snapshot = await this.askRenderer('context', { terminalId: String(req.terminalId ?? '') })
        return { ok: true, data: buildEnvironmentContext(snapshot) }
      }

      case 'briefing': {
        const snapshot = await this.askRenderer('context', { terminalId: String(req.terminalId ?? '') })
        const target = String(this.arg(req, 'target') ?? req.terminalId ?? '')
        const identity = buildAgentIdentity({ terminalId: target, workspace: snapshot.workspace, agents: snapshot.agents ?? [] })
        const context = buildEnvironmentContext(snapshot)
        return { ok: true, data: buildAwarenessBriefing(identity, context) }
      }

      case 'control': {
        const action = String(this.arg(req, 'action') ?? '').toLowerCase()
        const rawTarget = String(this.arg(req, 'target') ?? req.terminalId ?? '')
        if (action === 'focus') {
          return { ok: true, data: await this.askRenderer('control', { action: 'focus', target: rawTarget }) }
        }
        if (action === 'rename') {
          const name = this.arg(req, 'name') ?? this.arg(req, 'text')
          return { ok: true, data: await this.askRenderer('node', { action: 'rename', payload: { target: rawTarget, name } }) }
        }
        if (action !== 'message' && action !== 'interrupt') {
          return { ok: false, error: `ação de controle desconhecida: ${action || 'vazia'}` }
        }
        const id = await this.resolveTargetId(rawTarget)
        if (action === 'interrupt') {
          return this.pty.interrupt(id)
            ? { ok: true, data: { id, interrupted: true } }
            : { ok: false, error: 'não foi possível interromper o terminal' }
        }
        const text = String(this.arg(req, 'text') ?? this.arg(req, 'prompt') ?? '')
        if (!text.trim()) return { ok: false, error: 'texto ausente' }
        this.pty.write(id, text + '\r')
        return { ok: true, data: { id, sent: text } }
      }

      case 'update': {
        if (!this.updater) return { ok: false, error: 'verificador de atualizações indisponível' }
        const action = String(this.arg(req, 'action') ?? 'check').toLowerCase()
        try {
          if (action === 'check') return { ok: true, data: await this.updater.check() }
          if (action === 'download') return { ok: true, data: await this.updater.download() }
          if (action === 'status') return { ok: true, data: this.updater.getState() }
          if (action === 'install') {
            this.updater.install()
            return { ok: true, data: this.updater.getState() }
          }
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : String(error) }
        }
        return { ok: false, error: `ação de atualização desconhecida: ${action}` }
      }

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
        if (!resolved.item) return { ok: false, error: resolved.error }

        const id = resolved.item.id
        const interrupt = this.arg(req, 'interrupt')
        if (interrupt === true || String(interrupt).toLowerCase() === 'true') this.pty.interrupt(id)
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
        if (!out.trim()) {
          const status = this.pty.list().find((p: any) => p.id === id)?.status
          if (status && status !== 'idle') {
            return {
              ok: false,
              error: `terminal ocupado (${status}); interrompa com "omaestri interrupt ${id}" e reenvie`
            }
          }
        } else {
          const caller = String(req.terminalId || 'cli')
          if (caller !== id && this.busEnabled()) {
            this.bus.publish({ from: id, to: caller, text: out.slice(0, ASK_RELAY_LIMIT) })
          }
        }
        return { ok: true, data: out }
      }

      case 'interrupt': {
        const target = this.arg(req, 'target') ?? this.arg(req, 'name') ?? this.arg(req, 'agent') ?? this.arg(req, 'alvo')
        if (target === undefined || target === null || !String(target).trim()) {
          return { ok: false, error: 'destinatário ausente' }
        }
        const renderer = await this.askRenderer('list', {})
        const agents: AgentSummary[] = Array.isArray(renderer?.agents) ? renderer.agents : []
        const resolved = this.resolveAgent(agents, String(target))
        if (!resolved.item) return { ok: false, error: resolved.error }
        return this.pty.interrupt(resolved.item.id)
          ? { ok: true, data: { id: resolved.item.id, interrupted: true } }
          : { ok: false, error: 'não foi possível interromper o terminal' }
      }

      case 'rename': {
        const rawName = this.arg(req, 'name') ?? this.arg(req, 'title') ?? this.arg(req, 'text')
        const name = normalizeNodeTitle(rawName)
        if (!name) return { ok: false, error: 'nome ausente: informe o novo nome da janela' }

        const caller = String(req.terminalId || '')
        const rawTarget = String(
          this.arg(req, 'target') ?? this.arg(req, 'alvo') ?? '@me'
        ).trim()
        const selfAlias = ['@me', 'me', 'self'].includes(rawTarget.toLowerCase())
        if (selfAlias && !caller) {
          return { ok: false, error: 'renomear a si mesmo só funciona dentro de um terminal' }
        }

        const renderer = await this.askRenderer('list', {})
        const items = [
          ...(Array.isArray(renderer?.agents) ? renderer.agents : []),
          ...(Array.isArray(renderer?.notes) ? renderer.notes : []),
          ...(Array.isArray(renderer?.portals) ? renderer.portals : [])
        ].map((item: any) => ({ id: String(item.id), name: String(item.name ?? '') }))
        const resolved = this.resolveTarget(items, selfAlias ? caller : rawTarget, 'nó')
        if (!resolved.item) {
          return {
            ok: false,
            error: String(resolved.error)
              .replace(/^nó not found:/, 'nó não encontrado:')
              .replace(/^ambiguous nó:/, 'nó ambíguo:')
          }
        }

        try {
          const data = await this.askRenderer('node', {
            action: 'rename',
            terminalId: caller,
            payload: { target: resolved.item.id, name }
          })
          return { ok: true, data }
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : String(error) }
        }
      }

      case 'say': {
        const target = this.arg(req, 'target') ?? this.arg(req, 'name') ?? this.arg(req, 'agent') ?? this.arg(req, 'alvo')
        const prompt = this.arg(req, 'prompt') ?? this.arg(req, 'message') ?? this.arg(req, 'text') ?? this.arg(req, 'texto')
        if (!target) return { ok: false, error: 'missing target' }
        if (prompt === undefined || prompt === null) return { ok: false, error: 'missing prompt' }

        const renderer = await this.askRenderer('list', {})
        const agents: AgentSummary[] = Array.isArray(renderer?.agents) ? renderer.agents : []
        const resolved = this.resolveAgent(agents, String(target))
        if (!resolved.item) return { ok: false, error: resolved.error }

        this.pty.write(resolved.item.id, String(prompt) + '\r')
        return { ok: true, data: true }
      }

      case 'check': {
        const target = this.arg(req, 'target') ?? this.arg(req, 'name') ?? this.arg(req, 'agent') ?? this.arg(req, 'alvo')
        const lines = Number(this.arg(req, 'lines') ?? this.arg(req, 'n') ?? 200)
        if (!target) return { ok: false, error: 'missing target' }

        const renderer = await this.askRenderer('list', {})
        const agents: AgentSummary[] = Array.isArray(renderer?.agents) ? renderer.agents : []
        const resolved = this.resolveAgent(agents, String(target))
        if (!resolved.item) return { ok: false, error: resolved.error }

        const raw = this.pty.tail(resolved.item.id, Number.isFinite(lines) ? lines : 200)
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

      case 'send': {
        if (!this.busEnabled()) return { ok: false, error: 'bus de mensagens desabilitado nas configurações' }
        const target = this.arg(req, 'target') ?? this.arg(req, 'name') ?? this.arg(req, 'agent') ?? this.arg(req, 'alvo')
        const text = this.arg(req, 'text') ?? this.arg(req, 'prompt') ?? this.arg(req, 'message') ?? this.arg(req, 'texto')
        if (target === undefined || target === null || !String(target).trim()) return { ok: false, error: 'destinatário ausente' }
        if (text === undefined || text === null || !String(text).trim()) return { ok: false, error: 'texto ausente' }

        const from = String(req.terminalId || 'cli')
        const renderer = await this.askRenderer('list', {})
        const agents: AgentSummary[] = Array.isArray(renderer?.agents) ? renderer.agents : []
        const agent = this.resolveAgent(agents, String(target))
        if (agent.item) {
          this.pty.write(agent.item.id, String(text) + '\r')
          const message = this.bus.publish({ from, to: agent.item.id, text: String(text) })
          return { ok: true, data: message }
        }

        const portals: PortalSummary[] = Array.isArray(renderer?.portals) ? renderer.portals : []
        const portal = this.resolveTarget(portals, String(target), 'portal')
        if (portal.item) {
          const message = this.bus.publish({ from, to: portal.item.id, text: String(text) })
          return { ok: true, data: message }
        }

        const message = this.bus.publish({ from, to: String(target), channel: String(target), text: String(text) })
        return { ok: true, data: message }
      }

      case 'page': {
        const action = String(this.arg(req, 'action') ?? 'list').toLowerCase()
        const renderer = await this.askRenderer('list', {})
        const portals: PortalSummary[] = Array.isArray(renderer?.portals) ? renderer.portals : []
        if (action === 'list') return { ok: true, data: portals }
        if (this.getSettings().pageControlEnabled === false) {
          return { ok: false, error: 'controle de portal desabilitado nas configurações' }
        }

        const target = this.arg(req, 'target') ?? this.arg(req, 'portal') ?? this.arg(req, 'alvo')
        if (target === undefined || target === null || !String(target).trim()) {
          return { ok: false, error: 'portal ausente' }
        }
        const resolved = this.resolveTarget(portals, String(target), 'portal')
        if (!resolved.item) {
          return {
            ok: false,
            error: String(resolved.error)
              .replace(/^ambiguous portal:/, 'portal ambíguo:')
              .replace(/^portal not found:/, 'portal não encontrado:')
          }
        }

        const pageAction = normalizePageAction({
          ...this.stripKeys(req.args, ['action', 'target', 'portal', 'alvo', 'json']),
          action,
          portalId: resolved.item.id
        })
        if (!pageAction) return { ok: false, error: 'ação de página inválida' }
        if (!this.pageController) return { ok: false, error: 'controle de portal indisponível' }

        try {
          const data = await this.pageController.run(resolved.item, pageAction)
          if (data.result?.error) return { ok: false, error: String(data.result.error) }
          return { ok: true, data }
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : String(error) }
        }
      }

      case 'obsidian': {
        if (!this.obsidian) return { ok: false, error: 'obsidian indisponível' }
        const action = String(this.arg(req, 'action') ?? 'status').toLowerCase()
        const target = this.arg(req, 'target')
        const terminalId = String(req.terminalId || '')
        const safeTarget = target === undefined || target === null || !String(target).trim()
          ? undefined
          : String(target)

        try {
          switch (action) {
            case 'status':
              return { ok: true, data: this.obsidian.status() }

            case 'connect': {
              const rawPath = this.arg(req, 'path')
              if (rawPath === undefined || rawPath === null || !String(rawPath).trim()) {
                return { ok: false, error: 'caminho do vault ausente' }
              }
              const resolved = this.obsidian.resolveRoot(String(rawPath))
              if (!resolved) return { ok: false, error: `diretório do vault não encontrado: ${rawPath}` }
              const data = await this.askRenderer('vault', {
                action: 'connect', terminalId, payload: { path: resolved }
              })
              return { ok: true, data }
            }

            case 'disconnect': {
              const data = await this.askRenderer('vault', { action: 'disconnect', terminalId, payload: {} })
              return { ok: true, data }
            }

            case 'list':
              return { ok: true, data: this.obsidian.list() }

            case 'search': {
              const query = String(this.arg(req, 'query') ?? '')
              return { ok: true, data: this.obsidian.search(query) }
            }

            case 'read': {
              if (!safeTarget || !isSafeVaultPath(safeTarget)) {
                return { ok: false, error: 'caminho fora do vault do obsidian' }
              }
              return { ok: true, data: this.obsidian.read(safeTarget) }
            }

            case 'write': {
              if (!safeTarget || !isSafeVaultPath(safeTarget)) {
                return { ok: false, error: 'caminho fora do vault do obsidian' }
              }
              let content = String(this.arg(req, 'content') ?? '')
              const append = this.arg(req, 'append')
              if (append !== undefined && append !== null && String(append).trim()) {
                let existing = ''
                try { existing = this.obsidian!.read(safeTarget) } catch { existing = '' }
                const separator = existing && !existing.endsWith('\n') ? '\n' : ''
                content = `${existing}${separator}${String(append)}`
              }
              this.obsidian.write(safeTarget, content)
              const data = await this.askRenderer('vault', {
                action: 'update', terminalId, payload: { path: safeTarget, content }
              })
              return { ok: true, data }
            }

            case 'create': {
              const title = String(this.arg(req, 'title') ?? '').trim() || 'Nota'
              const content = String(this.arg(req, 'content') ?? '')
              const path = vaultNotePath(title)
              this.obsidian.write(path, content)
              const data = await this.askRenderer('vault', {
                action: 'attach', terminalId, payload: { path, title, content }
              })
              return { ok: true, data }
            }

            case 'open': {
              if (safeTarget && !isSafeVaultPath(safeTarget)) {
                return { ok: false, error: 'caminho fora do vault do obsidian' }
              }
              return { ok: true, data: this.obsidian.open(safeTarget) }
            }

            case 'import': {
              const notes = this.obsidian.list()
              const data = await this.askRenderer('vault', {
                action: 'import', terminalId, payload: { notes }
              })
              return { ok: true, data }
            }

            default:
              return { ok: false, error: `ação obsidian inválida: ${action}` }
          }
        } catch (error) {
          return { ok: false, error: error instanceof Error ? error.message : String(error) }
        }
      }

      case 'reply': {
        if (!this.busEnabled()) return { ok: false, error: 'bus de mensagens desabilitado nas configurações' }
        const id = this.arg(req, 'id')
        const text = this.arg(req, 'text') ?? this.arg(req, 'prompt') ?? this.arg(req, 'message') ?? this.arg(req, 'texto')
        if (id === undefined || id === null || !String(id).trim()) return { ok: false, error: 'id da mensagem ausente' }
        if (text === undefined || text === null || !String(text).trim()) return { ok: false, error: 'texto ausente' }

        const message = this.bus.reply(String(id), String(text))
        if (!message) return { ok: false, error: `mensagem não encontrada: ${id}` }
        return { ok: true, data: message }
      }

      case 'inbox': {
        if (!this.busEnabled()) return { ok: false, error: 'bus de mensagens desabilitado nas configurações' }
        const target = this.arg(req, 'target') ?? this.arg(req, 'name') ?? this.arg(req, 'agent') ?? this.arg(req, 'alvo') ?? req.terminalId
        if (target === undefined || target === null || !String(target).trim()) return { ok: false, error: 'destinatário ausente' }

        const requestedLines = Number(this.arg(req, 'lines') ?? this.arg(req, 'limit') ?? 50)
        const limit = Number.isFinite(requestedLines) && requestedLines > 0
          ? Math.min(Math.floor(requestedLines), 500)
          : 50
        const configuredWait = Number(this.getSettings().busReplyTimeout)
        const requestedWait = Number(this.arg(req, 'wait') ?? (Number.isFinite(configuredWait) ? configuredWait : 0))
        const wait = Number.isFinite(requestedWait) ? Math.min(Math.max(requestedWait, 0), 60000) : 0
        const deadline = Date.now() + wait

        let messages = this.bus.inbox(String(target), limit)
        while (!messages.length && Date.now() < deadline) {
          await new Promise<void>((resolve) => setTimeout(resolve, Math.min(250, Math.max(1, deadline - Date.now()))))
          messages = this.bus.inbox(String(target), limit)
        }
        return { ok: true, data: messages }
      }

      default:
        return { ok: false, error: `unknown command: ${req.command}` }
    }
  }

  async askFromApp(target: string, prompt: string, wait = 900): Promise<string> {
    const name = String(target ?? '').trim()
    const text = String(prompt ?? '')
    if (!name) throw new Error('destinatário ausente')
    if (!text.trim()) throw new Error('mensagem ausente')

    const renderer = await this.askRenderer('list', {})
    const agents: AgentSummary[] = Array.isArray(renderer?.agents) ? renderer.agents : []
    const resolved = this.resolveAgent(agents, name)
    if (!resolved.item) throw new Error(String(resolved.error ?? 'agente não encontrado'))

    const id = resolved.item.id
    const mark = this.pty.mark(id)
    this.pty.write(id, text + '\r')
    await this.pty.waitForIdle(id, Number.isFinite(wait) && wait > 0 ? wait : 900)
    let out = stripAnsi(this.pty.since(id, mark) || '')
    if (out.startsWith(text)) out = out.slice(text.length)
    else {
      const echoed = out.indexOf(text)
      if (echoed >= 0 && echoed < 40) out = out.slice(echoed + text.length)
    }
    out = out.replace(/^[\r\n]+/, '').trim()
    if (!out) throw new Error('terminal ocupado ou sem resposta')
    return out
  }

  private arg(req: CliRequest, key: string): unknown {
    return req.args ? req.args[key] : undefined
  }

  private busEnabled(): boolean {
    return this.getSettings().busEnabled !== false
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

  private resolveAgent(agents: AgentSummary[], target: string): { item?: AgentSummary; error?: string } {
    return this.resolveTarget(agents, target, 'agent')
  }

  private async resolveTargetId(target: string): Promise<string> {
    if (!this.pty.list().some((item: any) => item.id === target)) {
      const renderer = (await this.askRenderer('list', {})) as { agents?: AgentSummary[] } | undefined
      const resolved = this.resolveAgent(renderer?.agents ?? [], target)
      if (resolved.item) return resolved.item.id
      if (resolved.error) throw new Error(resolved.error)
    }
    return target
  }

  private resolveTarget<T extends { id: string; name: string }>(
    items: T[],
    target: string,
    kind: string
  ): { item?: T; error?: string } {
    const name = (item: T) => String(item.name ?? '')
    const lowerTarget = target.toLowerCase()

    // 1. id exact
    let res = items.filter((item) => item.id === target)
    if (res.length === 1) return { item: res[0] }
    if (res.length > 1) return { error: `ambiguous ${kind} "${target}": ${res.map((item) => item.id).join(', ')}` }

    // 2. name/title exact
    res = items.filter((item) => name(item) === target)
    if (res.length === 1) return { item: res[0] }
    if (res.length > 1) return { error: `ambiguous ${kind} "${target}": ${res.map(name).join(', ')}` }

    // 3. name/title case-insensitive
    res = items.filter((item) => name(item).toLowerCase() === lowerTarget)
    if (res.length === 1) return { item: res[0] }
    if (res.length > 1) return { error: `ambiguous ${kind} "${target}": ${res.map(name).join(', ')}` }

    // 4. unique prefix of id or name
    res = items.filter(
      (item) => item.id.startsWith(target) || name(item).toLowerCase().startsWith(lowerTarget)
    )
    if (res.length === 1) return { item: res[0] }
    if (res.length > 1) return { error: `ambiguous ${kind} "${target}": ${res.map(name).join(', ')}` }

    const names = items.map(name).join(', ')
    return { error: `${kind} not found: "${target}"${names ? ` (available: ${names})` : ''}` }
  }
}