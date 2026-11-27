import { useEffect, useRef, useState } from 'react'
import { useWorkspace } from '../store'
import { api } from '../api'
import { NodeShell } from './NodeShell'
import { MarkdownPreview } from './MarkdownPreview'
import type { CanvasNode, NoteNode as NoteNodeType } from '@shared/types'

function vaultError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/não conectado|não encontrada|not found/i.test(message)) return 'Vault não conectado ou nota não encontrada.'
  return `Vault não conectado ou indisponível: ${message}`
}

export function NoteNode({ node }: { node: CanvasNode }) {
  const note = node as NoteNodeType
  const updateNode = useWorkspace((s) => s.updateNode)
  const [editing, setEditing] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)
  const lastSynced = useRef<string | null>(null)
  const ready = useRef(false)

  useEffect(() => {
    if (!note.vaultPath) return
    let alive = true
    void api.vaultRead(note.vaultPath!).then((content) => {
      lastSynced.current = content
      if (alive) setSyncError(null)
      if (!alive) return
      const current = useWorkspace.getState().workspace.nodes.find((n) => n.id === note.id)
      if (current && current.type === 'note' && current.content !== content) {
        useWorkspace.getState().updateNode(note.id, { content })
      }
    }).catch((error) => {
      if (alive) setSyncError(vaultError(error))
    }).finally(() => { ready.current = true })
    return () => { alive = false }
  }, [note.id, note.vaultPath])

  useEffect(() => {
    if (!note.vaultPath || !ready.current || note.content === lastSynced.current) return
    const timer = setTimeout(() => {
      void api.vaultWrite(note.vaultPath!, note.content).then(() => {
        lastSynced.current = note.content
        setSyncError(null)
      }).catch((error) => setSyncError(vaultError(error)))
    }, 500)
    return () => clearTimeout(timer)
  }, [note.id, note.content, note.vaultPath])

  useEffect(() => {
    const edit = () => {
      if (useWorkspace.getState().selectedId === note.id) setEditing(true)
    }
    window.addEventListener('demaestro:edit-node', edit)
    return () => window.removeEventListener('demaestro:edit-node', edit)
  }, [note.id])

  return (
    <NodeShell node={node}>
      {syncError && (
        <div className="vault-node-alert" role="alert">
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('demaestro:open-settings'))}
          >
            Configurar vault
          </button>
        </div>
      )}
      {editing ? (
        <textarea
          className="note-textarea"
          value={note.content}
          onChange={(e) => updateNode(note.id, { content: e.target.value })}
          onBlur={() => setEditing(false)}
          autoFocus
        />
      ) : (
        <div onDoubleClick={() => setEditing(true)} style={{ height: '100%' }}>
          <MarkdownPreview content={note.content} />
        </div>
      )}
    </NodeShell>
  )
}