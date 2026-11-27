import { useEffect, useState } from 'react'
import { PRESET_IDS, PRESETS } from '@shared/types'
import type { PresetId } from '@shared/types'
import { vaultNotePath } from '@shared/obsidian'
import { api } from '../api'
import type { VaultStatus } from '../api'
import { useSettings } from '../settings'
import { useWorkspace } from '../store'
import { createCanvasNode } from './createNode'
import { Icon } from './Icons'

interface PresetChatDialogProps {
  open: boolean
  onClose(): void
}

interface ChatMessage {
  role: 'user' | 'agent'
  text: string
}

const PRESET_FORMAT = 'Objetivo / Comando / Prompt inicial / Critérios'

const SUGGESTIONS = [
  {
    label: 'Preset de estudo',
    prompt: `Monte um preset de estudo no formato ${PRESET_FORMAT}. Seja específico sobre revisão, exercícios e critérios de conclusão.`
  },
  {
    label: 'Preset de código',
    prompt: `Monte um preset de desenvolvimento no formato ${PRESET_FORMAT}. Inclua planejamento, testes e verificação antes de concluir.`
  },
  {
    label: 'Revisar nota do vault',
    prompt: `Monte um preset para revisar notas Markdown do vault no formato ${PRESET_FORMAT}, com foco em clareza e hierarquia.`
  }
]

export function PresetChatDialog({ open, onClose }: PresetChatDialogProps) {
  const nodes = useWorkspace((s) => s.workspace.nodes)
  const terminals = nodes.filter((node) => node.type === 'terminal')
  const setSettings = useSettings((s) => s.setSettings)
  const [agent, setAgent] = useState('')
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<VaultStatus | null>(null)
  const [preset, setPreset] = useState<PresetId>(() => useSettings.getState().settings.defaultPreset)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    let alive = true
    setAgent((current) => current || terminals[0]?.id || '')
    void api.vaultStatus().then((next) => {
      if (alive) setStatus(next)
    }).catch(() => {
      if (alive) setStatus(null)
    })
    return () => { alive = false }
  }, [open])

  if (!open) return null

  const answer = [...messages].reverse().find((message) => message.role === 'agent')?.text ?? ''

  const send = (text: string) => {
    const prompt = text.trim()
    if (!prompt || busy) return
    if (!agent) {
      setError('Abra um terminal de agente para usar o chat de preset.')
      return
    }
    setError('')
    setDraft('')
    setMessages((current) => [...current, { role: 'user', text: prompt }])
    setBusy(true)
    void api.ask(agent, prompt).then((text) => {
      setMessages((current) => [...current, { role: 'agent', text }])
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    }).finally(() => setBusy(false))
  }

  const save = () => {
    if (!answer) {
      setError('Ainda não há uma resposta para salvar.')
      return
    }
    if (!status?.connected) {
      setError('Nenhum vault selecionado. Escolha uma pasta em Configurações → Obsidian.')
      return
    }
    const relative = vaultNotePath(`Preset ${Date.now()}`)
    void api.vaultWrite(relative, answer).then(() => {
      const store = useWorkspace.getState()
      const node = createCanvasNode('note', store.workspace.nodes, store.workspace.viewport, {
        title: 'Preset sugerido',
        content: answer,
        vaultPath: relative
      })
      store.addNode(node)
      store.select(node.id)
      setError('')
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    })
  }

  return (
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="chat-dialog dialog" role="dialog" aria-modal="true" aria-label="Chat de preset">
        <header className="chat-header">
          <div className="dialog-heading">
            <span className="dialog-mark"><Icon name="terminal" size={15} /></span>
            <div>
              <p className="dialog-eyebrow">Agente · Preset</p>
              <h2 className="dialog-title">Chat de preset</h2>
            </div>
          </div>
          <button type="button" className="dialog-close" aria-label="Fechar chat" onClick={onClose}>
            <Icon name="close" size={14} />
          </button>
        </header>
        <p className="chat-intro">Descreva o que você quer estudar ou desenvolver. O agente devolve um preset em {PRESET_FORMAT}.</p>

        <div className="chat-context">
          <div className="chat-row">
            <label htmlFor="preset-chat-agent">Agente</label>
            <select
              id="preset-chat-agent"
              className="dialog-select"
              value={agent}
              onChange={(event) => setAgent(event.target.value)}
            >
              {!terminals.length && <option value="">Nenhum terminal aberto</option>}
              {terminals.map((terminal) => (
                <option key={terminal.id} value={terminal.id}>{terminal.title}</option>
              ))}
            </select>
          </div>

          {!terminals.length && (
            <p className="chat-hint">
              <Icon name="terminal" size={12} /> Abra um terminal de agente no canvas para começar.
            </p>
          )}
        </div>

        <div id="preset-chat-log" className="chat-log" role="log" aria-live="polite">
          {messages.length === 0 && (
            <div className="chat-empty-state">
              <Icon name="paperclip" size={18} />
              <p className="chat-empty">Nenhuma mensagem ainda. Escolha uma sugestão ou escreva abaixo.</p>
            </div>
          )}
          {messages.map((message, i) => (
            <div key={i} className={`chat-message ${message.role}`}>
              <span className="chat-avatar">{message.role === 'user' ? 'V' : 'IA'}</span>
              <div className="chat-message-body">
                <span className="chat-role">{message.role === 'user' ? 'Você' : 'Agente'}</span>
                <pre className="chat-text">{message.text}</pre>
              </div>
            </div>
          ))}
          {busy && <div className="chat-typing" aria-hidden="true"><span /><span /><span /></div>}
        </div>

        <div className="chat-suggestions">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion.label}
              type="button"
              className="btn-secondary chat-suggestion"
              disabled={!agent || busy}
              onClick={() => send(suggestion.prompt)}
            >
              <Icon name="target" size={13} /> {suggestion.label}
            </button>
          ))}
        </div>

        <div className="chat-compose">
          <label className="sr-only" htmlFor="preset-chat-input">Mensagem</label>
          <textarea
            id="preset-chat-input"
            className="dialog-input"
            rows={3}
            value={draft}
            placeholder="Ex.: monte um preset para estudar Rust em 4 semanas"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                send(draft)
              }
            }}
          />
          <button
            type="button"
            id="preset-chat-send"
            className="btn-primary"
            disabled={!agent || !draft.trim() || busy}
            onClick={() => send(draft)}
          >
            {busy ? 'Pensando…' : 'Enviar'}
          </button>
        </div>
        <p className="chat-help">Enter envia · Shift+Enter quebra linha</p>

        {error && <p className="compose-error" role="alert">{error}</p>}

        <div className="chat-footer">
          <div className="chat-preset">
            <label htmlFor="preset-chat-default">Preset padrão</label>
            <select
              id="preset-chat-default"
              className="dialog-select"
              value={preset}
              onChange={(event) => setPreset(event.target.value as PresetId)}
            >
              {PRESET_IDS.map((id) => <option key={id} value={id}>{PRESETS[id].label}</option>)}
            </select>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => { setSettings({ defaultPreset: preset }); setError('') }}
            >
              Aplicar como padrão
            </button>
          </div>
          <button type="button" className="btn-secondary" disabled={!answer} onClick={save}>Salvar no vault</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Fechar</button>
        </div>
      </section>
    </div>
  )
}

export default PresetChatDialog
