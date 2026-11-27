import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { buildVaultTree } from '@shared/obsidian'
import { api } from '../api'
import type { VaultNote, VaultStatus } from '../api'
import { Icon } from './Icons'
import { MarkdownPreview } from './MarkdownPreview'
import { VaultTree } from './VaultTree'

interface VaultExplorerDialogProps {
  open: boolean
  onClose(): void
}

export function VaultExplorerDialog({ open, onClose }: VaultExplorerDialogProps): ReactElement | null {
  const [status, setStatus] = useState<VaultStatus | null>(null)
  const [notes, setNotes] = useState<VaultNote[]>([])
  const [folders, setFolders] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [selectedPath, setSelectedPath] = useState('')
  const [content, setContent] = useState('')
  const [saved, setSaved] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  const dirty = content !== saved
  const needle = query.trim().toLowerCase()
  const filtered = useMemo(
    () => needle
      ? notes.filter((note) => `${note.title} ${note.path}`.toLowerCase().includes(needle))
      : notes,
    [notes, needle]
  )
  const tree = useMemo(
    () => buildVaultTree(filtered.map((note) => note.path), folders),
    [filtered, folders]
  )

  useEffect(() => {
    if (!open) return
    let alive = true
    setError('')
    void Promise.all([api.vaultStatus(), api.vaultList(), api.vaultFolders()]).then(([nextStatus, nextNotes, nextFolders]) => {
      if (!alive) return
      setStatus(nextStatus)
      setNotes(nextNotes)
      setFolders(nextFolders)
      if (!nextNotes.some((note) => note.path === selectedPath)) {
        setSelectedPath(nextNotes[0]?.path ?? '')
      }
    }).catch((reason: unknown) => {
      if (alive) setError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => { alive = false }
  }, [open])

  useEffect(() => {
    if (!open || !selectedPath) {
      setContent('')
      setSaved('')
      return
    }
    let alive = true
    void api.vaultRead(selectedPath).then((value) => {
      if (!alive) return
      setContent(value)
      setSaved(value)
    }).catch((reason: unknown) => {
      if (alive) setError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => { alive = false }
  }, [open, selectedPath])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open) return null

  const connected = status?.connected === true
  const openSettings = () => window.dispatchEvent(new CustomEvent('demaestro:open-settings'))

  const chooseNote = (note: { path: string; title: string }) => {
    setError('')
    setSelectedPath(note.path)
  }

  const save = () => {
    if (!selectedPath || !dirty) return
    setError('')
    setSaving(true)
    void api.vaultWrite(selectedPath, content).then(() => {
      setSaved(content)
    }).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    }).finally(() => setSaving(false))
  }

  const openInObsidian = () => {
    void api.vaultOpen(selectedPath).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : String(reason))
    })
  }

  return (
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section
        className={`vault-explorer dialog${connected ? '' : ' vault-explorer-empty-state'}`}
        role="dialog"
        aria-modal="true"
        aria-label="Explorador da vault"
      >
        <header className="vault-explorer-header">
          <div className="dialog-heading">
            <span className="dialog-mark"><Icon name="folder" size={15} /></span>
            <div>
              <p className="dialog-eyebrow">Vault · Explorador</p>
              <h2 className="dialog-title">Explorador da vault</h2>
              <p className="dialog-path">
                <Icon name="target" size={12} /> {connected ? status?.path : 'Nenhum vault selecionado'}
              </p>
              <div className="vault-explorer-stats">
                <span>{notes.length} notas</span>
                <span>{folders.length} pastas</span>
                <span className={`vault-explorer-status${connected ? '' : ' offline'}`}>
                  <i aria-hidden="true" /> {connected ? 'Vault pronto' : 'Sem vault'}
                </span>
              </div>
            </div>
          </div>
          <button type="button" className="dialog-close" aria-label="Fechar explorador" onClick={onClose}>
            <Icon name="close" size={14} />
          </button>
        </header>

        {!connected && (
          <div className="vault-callout" role="alert">
            <strong>Nenhum vault selecionado.</strong> Escolha uma pasta em{' '}
            <button type="button" className="link-button" onClick={openSettings}>Configurações → Obsidian</button>.
          </div>
        )}

        <div className="vault-explorer-body">
          <aside className="vault-explorer-sidebar" aria-label="Pastas e notas do vault">
            <div className="note-column-title"><Icon name="folder" size={13} /> Pastas do vault</div>
            <label className="vault-explorer-search">
              <Icon name="search" size={14} />
              <input
                id="vault-explorer-search"
                type="search"
                value={query}
                placeholder="Buscar notas..."
                aria-label="Buscar notas no vault"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div id="vault-explorer-tree" className="vault-tree">
              {filtered.length
                ? <VaultTree node={tree} activePath={selectedPath} onNote={chooseNote} />
                : (
                  <div className="vault-explorer-empty">
                    <Icon name="search" size={16} />
                    <p className="note-column-hint">Nenhuma nota no vault.</p>
                  </div>
                )}
            </div>
            <p className="note-column-hint">Clique numa nota para abrir e editar. Pastas vazias também aparecem.</p>
          </aside>

          <section className="vault-explorer-editor" aria-label="Edição da nota">
            <div className="note-column-title"><Icon name="pencil" size={13} /> Conteúdo Markdown</div>
            {selectedPath ? (
              <>
                <div className="vault-explorer-meta">
                  <code id="vault-explorer-path">{selectedPath}</code>
                  <span className={`vault-explorer-state${dirty ? ' dirty' : ''}`}>
                    <i aria-hidden="true" /> {dirty ? 'Alterações não salvas' : 'Sem alterações'}
                  </span>
                </div>
                <textarea
                  id="vault-explorer-content"
                  className="dialog-input compose-content"
                  value={content}
                  spellCheck={false}
                  onChange={(event) => setContent(event.target.value)}
                />
                <details className="note-preview-details">
                  <summary>Prévia</summary>
                  <MarkdownPreview content={content} />
                </details>
              </>
            ) : (
              <p className="note-column-hint">Selecione uma nota na árvore para editar.</p>
            )}
          </section>
        </div>

        {error && <p className="compose-error" role="alert">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="btn-primary vault-explorer-setup" onClick={openSettings}>
            Configurar Obsidian
          </button>
          <button
            type="button"
            id="vault-explorer-save"
            className="btn-primary"
            disabled={!selectedPath || !dirty || saving}
            onClick={save}
          >
            {saving ? 'Salvando…' : 'Salvar alterações'}
          </button>
          <button type="button" className="btn-secondary" disabled={!selectedPath} onClick={openInObsidian}>
            Abrir no Obsidian
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>Fechar</button>
        </div>
      </section>
    </div>
  )
}

export default VaultExplorerDialog
