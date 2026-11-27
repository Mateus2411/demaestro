import { useEffect, useMemo, useState } from 'react'
import {
  buildVaultTree,
  isSafeVaultPath,
  noteDestinationPath,
  titleFromVaultPath
} from '@shared/obsidian'
import type { VaultTreeNode } from '@shared/obsidian'
import type { NoteNode as NoteNodeType } from '@shared/types'
import { api } from '../api'
import type { VaultNote, VaultStatus } from '../api'
import { useWorkspace } from '../store'
import { createCanvasNode } from './createNode'
import { Icon } from './Icons'
import { MarkdownPreview } from './MarkdownPreview'

interface VaultComposeDialogProps {
  open: boolean
  nodeId?: string | null
  onClose(): void
}

interface ChatMessage {
  role: 'user' | 'agent'
  text: string
}

const REVIEW_PROMPT = 'Posso adicionar esta nota ao vault? Está boa assim? Sugira ajustes.'

function folderOf(relative: string): string {
  const parts = String(relative ?? '').split('/')
  parts.pop()
  return parts.join('/')
}

function TreeBranch({
  node,
  activeFolder,
  activePath,
  onFolder,
  onNote
}: {
  node: VaultTreeNode
  activeFolder: string
  activePath: string
  onFolder(path: string): void
  onNote(note: { path: string; title: string }): void
}) {
  const [expanded, setExpanded] = useState(true)

  return (
    <div className="vault-tree-branch">
      {node.path && (
        <div className="vault-tree-row">
          <button
            type="button"
            className="vault-tree-twisty"
            aria-label={`${expanded ? 'Contrair' : 'Expandir'} ${node.name}`}
            onClick={() => setExpanded((current) => !current)}
          >
            <Icon name="chevron-down" size={12} />
          </button>
          <button
            type="button"
            className={`vault-tree-folder${activeFolder === node.path ? ' active' : ''}`}
            onClick={() => onFolder(node.path)}
          >
            <Icon name="folder" size={13} />
            <span>{node.name}</span>
          </button>
        </div>
      )}
      {(node.path ? expanded : true) && (
        <div className={`vault-tree-children${node.path ? ' indented' : ''}`}>
          {node.folders.map((child) => (
            <TreeBranch
              key={child.path}
              node={child}
              activeFolder={activeFolder}
              activePath={activePath}
              onFolder={onFolder}
              onNote={onNote}
            />
          ))}
          {node.notes.map((note) => (
            <button
              type="button"
              key={note.path}
              className={`vault-tree-note${activePath === note.path ? ' active' : ''}`}
              title={note.path}
              onClick={() => onNote(note)}
            >
              <Icon name="note" size={13} />
              <span>{note.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function VaultComposeDialog({ open, nodeId, onClose }: VaultComposeDialogProps) {
  const nodes = useWorkspace((s) => s.workspace.nodes)
  const terminals = nodes.filter((node) => node.type === 'terminal')
  const [status, setStatus] = useState<VaultStatus | null>(null)
  const [notes, setNotes] = useState<VaultNote[]>([])
  const [folder, setFolder] = useState('')
  const [title, setTitle] = useState('')
  const [sourcePath, setSourcePath] = useState('')
  const [content, setContent] = useState('')
  const [agent, setAgent] = useState('')
  const [chat, setChat] = useState<ChatMessage[]>([])
  const [prompt, setPrompt] = useState('')
  const [response, setResponse] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const tree = useMemo(() => buildVaultTree(notes.map((note) => note.path)), [notes])

  useEffect(() => {
    if (!open) return
    let alive = true
    setAgent((current) => current || terminals[0]?.id || '')
    void api.vaultStatus().then((next) => {
      if (alive) setStatus(next)
    }).catch(() => {
      if (alive) setStatus(null)
    })
    void api.vaultList().then((found) => {
      if (alive) setNotes(found)
    }).catch(() => {
      if (alive) setNotes([])
    })

    if (!nodeId) {
      setTitle('')
      setContent('')
      setFolder('')
      setSourcePath('')
      setChat([])
      setPrompt('')
      setResponse('')
      setError('')
      return () => { alive = false }
    }

    const current = nodes.find((node) => node.id === nodeId) as NoteNodeType | undefined
    if (current) {
      const relative = current.vaultPath && isSafeVaultPath(current.vaultPath) ? current.vaultPath : ''
      setTitle(current.title)
      setContent(current.content ?? '')
      setFolder(folderOf(relative))
      setSourcePath(relative)
      setChat([])
      setPrompt('')
      setResponse('')
      setError('')
      if (relative) {
        void api.vaultRead(relative).then((file) => {
          if (alive) setContent(file)
        }).catch(() => {
          if (alive) setContent(current.content ?? '')
        })
      }
    }
    return () => { alive = false }
  }, [open, nodeId])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const connected = status?.connected === true
  const relative = noteDestinationPath(title, folder, sourcePath)
  const destination = `${status?.path ? `${status.path}/` : ''}${relative}`
  const openSettings = () => window.dispatchEvent(new CustomEvent('demaestro:open-settings'))

  const chooseFolder = (path: string) => {
    setFolder(path)
    setSourcePath('')
    setError('')
  }

  const chooseNote = (note: { path: string; title: string }) => {
    setFolder(folderOf(note.path))
    setTitle(note.title)
    setSourcePath(note.path)
    setError('')
    void api.vaultRead(note.path).then((value) => {
      setContent(value)
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    })
  }

  const ask = () => {
    if (!agent) {
      setError('Abra um terminal de agente para conversar sobre a nota.')
      return
    }
    const question = prompt.trim()
    if (!question) {
      setError('Escreva o que você quer que o agente faça com a nota.')
      return
    }
    const folders = tree.folders.map((item) => item.path).join('\n') || '(raiz do vault)'
    const fullPrompt = [
      'Você está editando uma nota no vault Obsidian do Demaestro.',
      `Pastas do vault:\n${folders}`,
      `Destino: ${relative}`,
      `Rascunho:\n${content}`,
      question,
      REVIEW_PROMPT,
      'Devolva a versão final em Markdown.'
    ].join('\n\n')
    const asked = question
    setBusy(true)
    setError('')
    setChat((current) => [...current, { role: 'user', text: asked }])
    setPrompt('')
    void api.ask(agent, fullPrompt).then((answer) => {
      setResponse(answer)
      setChat((current) => [...current, { role: 'agent', text: answer }])
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    }).finally(() => setBusy(false))
  }

  const applyResponse = () => {
    if (!response) return
    setContent(response)
    setError('')
  }

  const save = () => {
    if (!isSafeVaultPath(relative)) {
      setError('Pasta ou título inválidos para uma nota do vault.')
      return
    }
    setError('')
    setSaving(true)
    void api.vaultWrite(relative, content).then(() => {
      const store = useWorkspace.getState()
      if (nodeId) {
        store.updateNode(nodeId, {
          title: title.trim() || 'Nota',
          content,
          vaultPath: relative,
          stack: 'Obsidian',
          mode: 'preview'
        })
        store.select(nodeId)
      } else {
        const node = createCanvasNode('note', store.workspace.nodes, store.workspace.viewport, {
          title: title.trim() || 'Nota',
          content,
          vaultPath: relative
        })
        store.addNode(node)
        store.select(node.id)
      }
      onClose()
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    }).finally(() => setSaving(false))
  }

  return (
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section
        className="note-workspace dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Editor de nota no vault"
      >
        <header className="note-workspace-header">
          <div>
            <h2 className="dialog-title">{nodeId ? 'Editar nota no vault' : 'Nova nota no vault'}</h2>
            <p className="note-workspace-path">
              Destino: <code id="vault-note-path">{destination}</code>
            </p>
          </div>
          <button type="button" className="dialog-close" aria-label="Fechar editor" onClick={onClose}>
            <Icon name="close" size={14} />
          </button>
        </header>

        {!connected && (
          <div className="vault-callout" role="alert">
            <strong>Nenhum vault selecionado.</strong> Escolha uma pasta em{' '}
            <button type="button" className="link-button" onClick={openSettings}>Configurações → Obsidian</button>.
          </div>
        )}

        <div className="note-workspace-body">
          <aside className="note-workspace-tree" aria-label="Pastas do vault">
            <div className="note-column-title"><Icon name="folder" size={13} /> Pastas do vault</div>
            <div id="vault-compose-folder" className="vault-tree">
              <TreeBranch
                node={tree}
                activeFolder={folder}
                activePath={relative}
                onFolder={chooseFolder}
                onNote={chooseNote}
              />
            </div>
            <p className="note-column-hint">Clique numa pasta para escolher o destino; clique numa nota para carregá-la.</p>
          </aside>

          <section className="note-workspace-editor" aria-label="Conteúdo da nota">
            <div className="note-column-title"><Icon name="note" size={13} /> Nota Markdown</div>
            <label className="note-field-label" htmlFor="vault-compose-title">Título</label>
            <input
              id="vault-compose-title"
              className="dialog-input"
              value={title}
              placeholder="Minha nota"
              onChange={(event) => setTitle(event.target.value)}
            />
            <label className="note-field-label" htmlFor="vault-compose-content">Conteúdo</label>
            <textarea
              id="vault-compose-content"
              className="dialog-input compose-content"
              value={content}
              placeholder={'# Título\n\nEscreva aqui em Markdown…'}
              onChange={(event) => setContent(event.target.value)}
            />
            <details className="note-preview-details">
              <summary>Prévia</summary>
              <MarkdownPreview content={content} />
            </details>
          </section>

          <aside className="note-workspace-chat" aria-label="Conversa com a IA">
            <div className="note-column-title"><Icon name="paperclip" size={13} /> IA Fluxo</div>
            <label className="note-field-label" htmlFor="vault-compose-agent">Agente</label>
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
            <div id="vault-chat-log" className="vault-chat-log" role="log" aria-live="polite">
              {!chat.length && <p className="note-column-hint">Peça sugestões, revisão ou um plano para esta nota.</p>}
              {chat.map((message, index) => (
                <div key={index} className={`vault-chat-bubble ${message.role}`}>{message.text}</div>
              ))}
            </div>
            {response && <pre id="vault-compose-response" className="compose-response">{response}</pre>}
            <textarea
              id="vault-chat-input"
              className="dialog-input vault-chat-input"
              rows={2}
              value={prompt}
              placeholder="O que você quer ajustar?"
              onChange={(event) => setPrompt(event.target.value)}
            />
            <div className="vault-chat-actions">
              <button
                type="button"
                id="vault-chat-send"
                className="btn-secondary"
                disabled={!connected || !agent || busy}
                onClick={ask}
              >
                {busy ? 'Pensando…' : 'Pedir revisão à IA'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={!response}
                onClick={applyResponse}
              >
                Aplicar resposta
              </button>
            </div>
          </aside>
        </div>

        {error && <p className="compose-error" role="alert">{error}</p>}

        <div className="dialog-actions">
          <button
            type="button"
            id="vault-compose-submit"
            className="btn-primary"
            disabled={!connected || !title.trim() || saving}
            onClick={save}
          >
            {saving ? 'Salvando…' : nodeId ? 'Salvar nota no vault' : 'Criar nota no vault'}
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
        </div>
      </section>
    </div>
  )
}

export default VaultComposeDialog
