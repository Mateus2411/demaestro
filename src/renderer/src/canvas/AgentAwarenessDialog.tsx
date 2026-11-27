import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { buildAgentIdentity, buildAwarenessBriefing, buildEnvironmentContext } from '@shared/agentAwareness'
import type { AgentIdentity, EnvironmentContext } from '@shared/agentAwareness'
import { api } from '../api'
import { useSettings } from '../settings'
import { useWorkspace } from '../store'
import { resolveNodeTarget } from '@shared/nodeNames'
import { handleAwarenessControl } from '../cliHandlers/awareness'
import type { DetectedAgent } from '../../../main/agents'

interface Props {
  open: boolean
  onClose(): void
}

function Icon({ name }: { name: 'identity' | 'world' | 'shield' | 'target' | 'copy' | 'close' }) {
  const paths = {
    identity: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.6 3.1-5.5 7-5.5s7 1.9 7 5.5" /></>,
    world: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9S14.4 18.5 12 21c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3Z" /></>,
    shield: <><path d="M12 3 5 6v5c0 4.4 3 7.7 7 10 4-2.3 7-5.6 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></>,
    target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />
  }
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function Section({ title, icon, children }: { title: string; icon: 'identity' | 'world' | 'shield' | 'target'; children: ReactNode }) {
  return (
    <section className="awareness-section">
      <h3><Icon name={icon} /> {title}</h3>
      <div className="awareness-grid">{children}</div>
    </section>
  )
}

function Field({ label, value }: { label: string; value: string | number | boolean }) {
  return (
    <div className="awareness-field">
      <span>{label}</span>
      <strong>{typeof value === 'boolean' ? (value ? 'Sim' : 'Não') : value}</strong>
    </div>
  )
}

export function AgentAwarenessDialog({ open, onClose }: Props) {
  const settings = useSettings((s) => s.settings)
  const [identity, setIdentity] = useState<AgentIdentity | null>(null)
  const [context, setContext] = useState<EnvironmentContext | null>(null)
  const [detected, setDetected] = useState<DetectedAgent[]>([])
  const [version, setVersion] = useState('')
  const [cloudStatus, setCloudStatus] = useState('')
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [messageTarget, setMessageTarget] = useState('')
  const [renameTarget, setRenameTarget] = useState('')
  const [renameValue, setRenameValue] = useState('')
  const [focusTarget, setFocusTarget] = useState('')

  const nodes = useWorkspace((s) => s.workspace.nodes)
  const terminalOptions = useMemo(
    () => nodes.filter((node) => node.type === 'terminal').map((node) => ({ id: node.id, name: node.title })),
    [nodes]
  )

  useEffect(() => {
    if (!open) return
    let alive = true
    setError('')
    setCopied(false)
    void api.agentsList().then((list) => { if (alive) setDetected(list) }).catch(() => {})
    void api.appVersion().then((value) => { if (alive) setVersion(value) }).catch(() => {})
    void api.cloudStatus().then((value) => {
      if (alive) setCloudStatus(value === 'connected' ? 'Conectado' : 'Desconectado')
    }).catch(() => {})
    return () => { alive = false }
  }, [open])

  useEffect(() => {
    if (!open) return
    const ws = useWorkspace.getState().workspace
    const snapshot = {
      workspace: ws,
      agents: nodes.filter((node) => node.type === 'terminal').map((node) => ({
        id: node.id, name: node.title, status: node.status, preset: node.preset
      })),
      settings,
      detectedAgents: detected.map((agent) => ({ name: agent.name, available: agent.available })),
      appVersion: version || '0.1.0',
      platform: 'desktop',
      cloudStatus
    }
    const current = terminalOptions[0]?.id ?? ''
    setIdentity(buildAgentIdentity({ terminalId: current, workspace: ws, agents: snapshot.agents }))
    setContext(buildEnvironmentContext(snapshot))
    setMessageTarget((target) => target || current)
    setRenameTarget((target) => target || current)
    setFocusTarget((target) => target || current)
  }, [open, nodes, settings, detected, version, cloudStatus, terminalOptions])

  const briefing = useMemo(
    () => identity && context ? buildAwarenessBriefing(identity, context) : '',
    [identity, context]
  )

  if (!open) return null

  const copyBriefing = () => {
    setCopied(false)
    void navigator.clipboard.writeText(briefing).then(() => {
      setCopied(true)
      setError('')
    }).catch(() => setError('Não foi possível copiar; selecione o texto manualmente.'))
  }

  const run = async (action: string, payload: Record<string, unknown>) => {
    setError('')
    try {
      const store = useWorkspace.getState()
      if (action === 'focus') {
        await handleAwarenessControl('focus', payload, {
          store,
          viewportSize: { w: window.innerWidth, h: window.innerHeight }
        })
        return
      }
      const target = String(payload.target ?? '')
      const resolved = resolveNodeTarget(store.workspace.nodes, target)
      if (!resolved.node) throw new Error(resolved.error ?? 'nó não encontrado')
      const id = resolved.node.id
      if (action === 'rename') {
        const name = String(payload.name ?? '').trim()
        if (!name) throw new Error('informe um nome')
        store.updateNode(id, { title: name })
      } else if (action === 'message') {
        const text = String(payload.text ?? '').trim()
        if (!text) throw new Error('informe o texto')
        await api.ptyWrite(id, text + '\r')
      } else if (action === 'interrupt') {
        await api.ptyWrite(id, '\u0003')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  const targetSelect = (value: string, onChange: (value: string) => void, id: string) => (
    <select id={id} className="dialog-select" value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Selecione um agente</option>
      {terminalOptions.map((option) => (
        <option key={option.id} value={option.id}>{option.name} ({option.id})</option>
      ))}
    </select>
  )

  return (
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="awareness-dialog dialog" role="dialog" aria-modal="true" aria-label="Consciência do agente">
        <header className="awareness-header">
          <div>
            <h2 className="dialog-title">Consciência do agente</h2>
            <p>Quem eu sou, onde estou e o que posso controlar.</p>
          </div>
          <button type="button" className="dialog-icon-button" onClick={onClose} aria-label="Fechar"><Icon name="close" /></button>
        </header>

        <div className="awareness-content">
          {error && <p className="awareness-error" role="alert">{error}</p>}

          <Section title="Quem eu sou" icon="identity">
            <Field label="Nome" value={identity?.name ?? '—'} />
            <Field label="ID" value={identity?.id ?? '—'} />
            <Field label="Preset" value={identity?.presetLabel ?? '—'} />
            <Field label="Papel" value={identity?.role ?? '—'} />
            <Field label="Status" value={identity?.status ?? '—'} />
            <Field label="Workspace" value={identity?.workspaceName ?? '—'} />
            <Field label="Nós" value={identity?.nodeCount ?? 0} />
            <Field label="Conexões" value={identity?.connectionCount ?? 0} />
            <Field label="Colegas" value={identity?.peers.map((peer) => peer.name).join(', ') || 'Nenhum'} />
          </Section>

          <Section title="Ambiente" icon="world">
            <Field label="Versão" value={context?.appVersion ?? '—'} />
            <Field label="Plataforma" value={context?.platform ?? '—'} />
            <Field label="Terminais" value={context?.workspace.terminals ?? 0} />
            <Field label="Notas" value={context?.workspace.notes ?? 0} />
            <Field label="Portais" value={context?.workspace.portals ?? 0} />
            <Field label="Nuvem" value={cloudStatus || 'Desconectado'} />
            <Field label="Bus" value={context?.permissions.busEnabled ?? false} />
            <Field label="Controle de portais" value={context?.permissions.pageControlEnabled ?? false} />
            <Field label="Origens permitidas" value={context?.permissions.allowedOrigins.join(', ') || 'Nenhuma'} />
            <Field label="Agentes no PC" value={detected.map((agent) => agent.name).join(', ') || 'Nenhum detectado'} />
          </Section>

          <Section title="Segurança" icon="shield">
            <Field label="Token da nuvem" value="Nunca exponha OMAESTRI_TOKEN" />
            <Field label="Comandos no terminal" value="Somente quando você pedir" />
            <Field label="Origens do bus" value="Respeita allowedOrigins" />
          </Section>

          <section className="awareness-section awareness-full">
            <h3>Briefing para o agente</h3>
            <p className="awareness-hint">Copie e cole no agente para ele lembrar quem é e o que pode fazer.</p>
            <pre id="awareness-briefing" className="awareness-briefing">{briefing}</pre>
            <button type="button" className="btn-secondary" onClick={copyBriefing}>
              <Icon name="copy" /> {copied ? 'Copiado' : 'Copiar briefing'}
            </button>
          </section>

          <Section title="Administração" icon="target">
            <div className="awareness-control">
              <label htmlFor="awareness-focus-target">Focar</label>
              {targetSelect(focusTarget, setFocusTarget, 'awareness-focus-target')}
              <button type="button" className="btn-secondary" onClick={() => { void run('focus', { target: focusTarget }) }}>Focar</button>
            </div>
            <div className="awareness-control">
              <label htmlFor="awareness-rename-target">Renomear</label>
              {targetSelect(renameTarget, setRenameTarget, 'awareness-rename-target')}
              <input id="awareness-rename-value" className="dialog-input" value={renameValue} placeholder="Novo nome" onChange={(event) => setRenameValue(event.target.value)} />
              <button type="button" className="btn-secondary" onClick={() => { void run('rename', { target: renameTarget, name: renameValue }) }}>Renomear</button>
            </div>
            <div className="awareness-control">
              <label htmlFor="awareness-message-target">Mensagem</label>
              {targetSelect(messageTarget, setMessageTarget, 'awareness-message-target')}
              <input id="awareness-message" className="dialog-input" value={message} placeholder="Texto para o terminal" onChange={(event) => setMessage(event.target.value)} />
              <button type="button" className="btn-secondary" onClick={() => { void run('message', { target: messageTarget, text: message }) }}>Enviar</button>
            </div>
            <div className="awareness-control">
              <label htmlFor="awareness-interrupt-target">Interromper</label>
              {targetSelect('', (value) => { if (value) void run('interrupt', { target: value }) }, 'awareness-interrupt-target')}
            </div>
          </Section>
        </div>

        <div className="dialog-actions">
          <button type="button" className="btn-primary" onClick={onClose}>Fechar</button>
        </div>
      </section>
    </div>
  )
}
