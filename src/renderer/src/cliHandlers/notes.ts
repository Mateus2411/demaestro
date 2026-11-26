import type { CanvasNode, NoteNode } from '@shared/types'
import { cryptoRandomId } from '@shared/workspace'
import { DEFAULT_NOTE_W, DEFAULT_NOTE_H } from '@shared/types'
import type { StoreState } from '../store'

export interface HandlerCtx {
  store: StoreState
  sourceTerminalId: string
}

function noteNodes(store: StoreState): NoteNode[] {
  return store.workspace.nodes.filter((n): n is NoteNode => n.type === 'note')
}

function resolveTarget(store: StoreState, target: string): NoteNode {
  const notes = noteNodes(store)
  const candidatesFor = (pred: (n: NoteNode) => boolean) => notes.filter(pred)

  // 1. id exato
  let matches = candidatesFor((n) => n.id === target)
  if (matches.length === 1) return matches[0]
  if (matches.length > 1) throw new Error('ambiguous target: ' + matches.map((n) => `${n.id} (${n.title})`).join(', '))

  // 2. título exato
  matches = candidatesFor((n) => n.title === target)
  if (matches.length === 1) return matches[0]
  if (matches.length > 1) throw new Error('ambiguous target: ' + matches.map((n) => `${n.id} (${n.title})`).join(', '))

  // 3. case-insensitive
  const lower = target.toLowerCase()
  matches = candidatesFor((n) => n.title.toLowerCase() === lower)
  if (matches.length === 1) return matches[0]
  if (matches.length > 1) throw new Error('ambiguous target: ' + matches.map((n) => `${n.id} (${n.title})`).join(', '))

  // 4. prefixo único de id/título
  matches = candidatesFor((n) => n.id.startsWith(target) || n.title.toLowerCase().startsWith(lower))
  if (matches.length === 1) return matches[0]
  if (matches.length === 0) throw new Error('note not found: ' + target)
  throw new Error('ambiguous target: ' + matches.map((n) => `${n.id} (${n.title})`).join(', '))
}

export async function handleNote(action: string, payload: any, ctx: HandlerCtx): Promise<any> {
  const { store } = ctx
  const p = payload ?? {}

  switch (action) {
    case 'list': {
      return noteNodes(store).map((n) => ({
        id: n.id,
        title: n.title,
        stack: n.stack,
        preview: n.content.slice(0, 120)
      }))
    }

    case 'create': {
      const title = (p.title as string | undefined) ?? 'Untitled'
      const stack = (p.stack as string | undefined) ?? 'Misc'
      const content = (p.content as string | undefined) ?? ''
      const nodes = store.workspace.nodes
      const z = nodes.reduce((m, n) => Math.max(m, n.z), 0) + 1
      const node: NoteNode = {
        id: cryptoRandomId(),
        type: 'note',
        title,
        frame: { x: 100, y: 100, w: DEFAULT_NOTE_W, h: DEFAULT_NOTE_H },
        z,
        content,
        stack,
        mode: 'preview'
      }
      store.addNode(node)
      return { id: node.id, title: node.title, stack: node.stack, content: node.content }
    }

    case 'show': {
      const node = resolveTarget(store, String(p.target ?? ''))
      return { id: node.id, title: node.title, stack: node.stack, content: node.content }
    }

    case 'update': {
      const node = resolveTarget(store, String(p.target ?? ''))
      const patch: Partial<NoteNode> = {}
      if (p.title !== undefined) patch.title = String(p.title)
      if (p.stack !== undefined) patch.stack = (p.stack === null ? null : String(p.stack))
      let content = node.content
      if (p.content !== undefined) content = String(p.content)
      if (p.append !== undefined) {
        const a = String(p.append)
        content = content ? content + '\n' + a : a
      }
      if (content !== node.content) patch.content = content
      store.updateNode(node.id, patch)
      const updated: NoteNode = { ...node, ...patch }
      return { id: updated.id, title: updated.title, stack: updated.stack, content: updated.content }
    }

    case 'delete': {
      const node = resolveTarget(store, String(p.target ?? ''))
      store.removeNode(node.id)
      return { ok: true }
    }

    default:
      throw new Error('unknown note action: ' + action)
  }
}