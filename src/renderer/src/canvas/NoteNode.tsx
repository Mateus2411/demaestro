import { useEffect, useState } from 'react'
import { useWorkspace } from '../store'
import { NodeShell } from './NodeShell'
import type { CanvasNode, NoteNode as NoteNodeType } from '@shared/types'

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return <code key={i}>{part.slice(1, -1)}</code>
    }
    return <span key={i}>{part}</span>
  })
}

function MarkdownPreview({ content }: { content: string }) {
  const lines = content.split('\n')
  const blocks: React.ReactNode[] = []
  let items: string[] = []
  const flush = () => {
    if (items.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`}>
          {items.map((it, i) => (
            <li key={i}>{renderInline(it)}</li>
          ))}
        </ul>
      )
      items = []
    }
  }
  lines.forEach((line) => {
    const h1 = line.match(/^#\s+(.*)$/)
    const h2 = line.match(/^##\s+(.*)$/)
    const h3 = line.match(/^###\s+(.*)$/)
    const li = line.match(/^[-*]\s+(.*)$/)
    if (h1) {
      flush()
      blocks.push(<h1 key={`h1-${blocks.length}`}>{renderInline(h1[1])}</h1>)
    } else if (h2) {
      flush()
      blocks.push(<h2 key={`h2-${blocks.length}`}>{renderInline(h2[1])}</h2>)
    } else if (h3) {
      flush()
      blocks.push(<h3 key={`h3-${blocks.length}`}>{renderInline(h3[1])}</h3>)
    } else if (li) {
      items.push(li[1])
    } else if (line.trim() === '') {
      flush()
      blocks.push(<br key={`br-${blocks.length}`} />)
    } else {
      flush()
      blocks.push(<p key={`p-${blocks.length}`}>{renderInline(line)}</p>)
    }
  })
  flush()
  return <div className="note-preview">{blocks}</div>
}

export function NoteNode({ node }: { node: CanvasNode }) {
  const note = node as NoteNodeType
  const updateNode = useWorkspace((s) => s.updateNode)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    const edit = () => {
      if (useWorkspace.getState().selectedId === note.id) setEditing(true)
    }
    window.addEventListener('demaestro:edit-node', edit)
    return () => window.removeEventListener('demaestro:edit-node', edit)
  }, [note.id])

  return (
    <NodeShell node={node}>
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