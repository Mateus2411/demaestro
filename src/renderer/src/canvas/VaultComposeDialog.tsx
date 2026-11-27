import { useEffect, useState } from 'react'
import { isSafeVaultPath, vaultNotePath } from '@shared/obsidian'
import { api } from '../api'
import type { VaultStatus } from '../api'
import { useWorkspace } from '../store'
import { createCanvasNode } from './createNode'

interface VaultComposeDialogProps {
  open: boolean
  onClose(): void
}

export function VaultComposeDialog({ open, onClose }: VaultComposeDialogProps) {
  const nodes = useWorkspace((s) => s.workspace.nodes)
  const terminals = nodes.filter((node) => node.type === 'terminal')
  const [status, setStatus] = useState<VaultStatus | null>(null)
  const [folders, setFolders] = useState<string[]>([])
  const [folder, setFolder] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [agent, setAgent] = useState('')
  const [response, setResponse] = useState('')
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
    void api.vaultList().then((notes) => {
      if (!alive) return
      const found = new Set<string>([''])
      for (const note of notes) {
        const relative = String(note?.path ?? '')
        const parts = relative.split('/').slice(0, -1)
        if (parts.length) found.add(parts.join('/'))
      }
      setFolders([...found].sort((a, b) => a.localeCompare(b)))
    }).catch(() => {
      if (alive) setFolders([''])
    })
    return () => { alive = false }
  }, [open])

  if (!open) return null

  const connected = status?.connected === true

  const openSettings = () => window.dispatchEvent(new CustomEvent('demaestro:open-settings'))

  const review = () => {
    if (!agent) {
      setError('Abra um terminal de agente para pedir a revisão.')
      return
    }
    const tree = folders.filter(Boolean).join('\n') || '(raiz do vault)'
    const prompt = [
      'Revise uma nota antes de salvá-la no vault Obsidian.',
      `Pastas do vault:\n${tree}`,
      `Rascunho:\n${content}`,
      'Posso adicionar esta nota ao vault? Está boa assim? Sugira ajustes. Devolva a versão final em Markdown.'
    ].join('\n\n')
    setBusy(true)
    setError('')
    void api.ask(agent, prompt).then((answer) => {
      setResponse(answer)
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    }).finally(() => setBusy(false))
  }

  const create = () => {
    const file = vaultNotePath(title)
    const relative = folder ? `${folder}/${file}` : file
    if (!isSafeVaultPath(relative)) {
      setError('Pasta ou título inválidos para uma nota do vault.')
      return
    }
    setError('')
    void api.vaultWrite(relative, content).then(() => {
      const store = useWorkspace.getState()
      const node = createCanvasNode('note', store.workspace.nodes, store.workspace.viewport, {
        title: title.trim() || 'Nota',
        content,
        vaultPath: relative
      })
      store.addNode(node)
      store.select(node.id)
      onClose()
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    })
  }

  return (
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="compose-dialog dialog" role="dialog" aria-modal="true" aria-label="Nota no vault">
        <h2 className="dialog-title">Nova nota no vault</h2>

        {!connected && (
          <div className="vault-callout" role="alert">
            <strong>Nenhum vault selecionado.</strong> Escolha uma pasta em{' '}
            <button type="button" className="link-button" onClick={openSettings}>Configurações → Obsidian</button>.
          </div>
        )}

        <div className="compose-row">
          <label htmlFor="vault-compose-folder">Pasta</label>
          <select
            id="vault-compose-folder"
            className="dialog-select"
            value={folder}
            onChange={(event) => setFolder(event.target.value)}
          >
            {folders.map((item) => (
              <option key={item} value={item}>{item || '(raiz do vault)'}</option>
            ))}
          </select>
        </div>

        <div className="compose-row">
          <label htmlFor="vault-compose-title">Título</label>
          <input
            id="vault-compose-title"
            className="dialog-input"
            value={title}
            placeholder="Minha nota"
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>

        <div className="compose-field">
          <label htmlFor="vault-compose-content">Conteúdo Markdown</label>
          <textarea
            id="vault-compose-content"
            className="dialog-input compose-content"
            rows={10}
            value={content}
            placeholder={'# Título\n\nEscreva aqui em Markdown…'}
            onChange={(event) => setContent(event.target.value)}
          />
        </div>

        <div className="compose-row">
          <label htmlFor="vault-compose-agent">Agente para revisão</label>
          <select
            id="vault-compose-agent"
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

        {error && <p className="compose-error" role="alert">{error}</p>}
        {response && <pre id="vault-compose-response" className="compose-response">{response}</pre>}

        <div className="dialog-actions">
          <button
            type="button"
            id="vault-compose-review"
            className="btn-secondary"
            disabled={!connected || !agent || busy}
            onClick={review}
          >
            {busy ? 'Revisando…' : 'Pedir revisão à IA'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={!response}
            onClick={() => setContent(response)}
          >
            Usar resposta
          </button>
          <button
            type="button"
            id="vault-compose-submit"
            className="btn-primary"
            disabled={!connected || !title.trim()}
            onClick={create}
          >
            Criar nota no vault
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
        </div>
      </section>
    </div>
  )
}

export default VaultComposeDialog
