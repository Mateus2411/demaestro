import type { AppSettings, NoteNode } from '@shared/types'
import { DEFAULT_NOTE_H, DEFAULT_NOTE_W } from '@shared/types'
import { cryptoRandomId } from '@shared/workspace'
import { isSafeVaultPath, titleFromVaultPath } from '@shared/obsidian'
import type { StoreState } from '../store'

export interface VaultHandlerCtx {
  store: StoreState
  setSettings(patch: Partial<AppSettings>): void
}

function noteForPath(store: StoreState, relative: string): NoteNode | undefined {
  return store.workspace.nodes.find(
    (node): node is NoteNode => node.type === 'note' && node.vaultPath === relative
  )
}

function makeNode(relative: string, title: string, content: string, z: number): NoteNode {
  return {
    id: cryptoRandomId(),
    type: 'note',
    title,
    frame: { x: 100, y: 100, w: DEFAULT_NOTE_W, h: DEFAULT_NOTE_H },
    z,
    content,
    stack: 'Obsidian',
    mode: 'preview',
    vaultPath: relative
  }
}

export async function handleVault(action: string, payload: any, ctx: VaultHandlerCtx): Promise<any> {
  const { store } = ctx
  const p = payload ?? {}

  switch (action) {
    case 'connect': {
      const path = String(p.path ?? '').trim()
      if (!path) throw new Error('caminho do vault ausente')
      ctx.setSettings({ obsidianVaultPath: path })
      return { connected: true, path }
    }

    case 'disconnect': {
      ctx.setSettings({ obsidianVaultPath: '' })
      return { connected: false, path: '' }
    }

    case 'attach': {
      const path = String(p.path ?? '')
      if (!isSafeVaultPath(path)) throw new Error('caminho fora do vault do obsidian')
      const existing = noteForPath(store, path)
      if (existing) return { id: existing.id, title: existing.title, vaultPath: path }
      const title = String(p.title ?? titleFromVaultPath(path))
      const content = String(p.content ?? '')
      const z = store.workspace.nodes.reduce((max, node) => Math.max(max, node.z), 0) + 1
      const node = makeNode(path, title, content, z)
      store.addNode(node)
      return { id: node.id, title: node.title, vaultPath: path }
    }

    case 'import': {
      const notes = Array.isArray(p.notes) ? p.notes : []
      const created: Array<{ id: string; title: string; vaultPath: string }> = []
      let z = store.workspace.nodes.reduce((max, node) => Math.max(max, node.z), 0)
      for (const item of notes) {
        const path = String(item?.path ?? '')
        if (!isSafeVaultPath(path) || noteForPath(store, path)) continue
        const title = String(item?.title ?? titleFromVaultPath(path))
        const content = String(item?.preview ?? '')
        const node = makeNode(path, title, content, ++z)
        store.addNode(node)
        created.push({ id: node.id, title: node.title, vaultPath: path })
      }
      return { imported: created.length, notes: created }
    }

    case 'update': {
      const path = String(p.path ?? '')
      if (!isSafeVaultPath(path)) throw new Error('caminho fora do vault do obsidian')
      const node = noteForPath(store, path)
      if (!node) throw new Error('nota vinculada não encontrada: ' + path)
      const patch: Partial<NoteNode> = {}
      if (p.content !== undefined) patch.content = String(p.content)
      if (p.title !== undefined) patch.title = String(p.title)
      store.updateNode(node.id, patch)
      return { id: node.id, vaultPath: path, ...patch }
    }

    default:
      throw new Error('ação do vault desconhecida: ' + action)
  }
}
