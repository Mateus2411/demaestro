import { describe, it, expect, vi } from 'vitest'
import { handleVault } from '../src/renderer/src/cliHandlers/vault'
import { createEmptyWorkspace } from '../src/shared/workspace'
import type { NoteNode } from '../src/shared/types'

function makeCtx() {
  const note: NoteNode = {
    id: 'note-1',
    type: 'note',
    title: 'Spec',
    frame: { x: 0, y: 0, w: 380, h: 320 },
    z: 1,
    content: 'oi',
    stack: 'Misc',
    mode: 'preview',
    vaultPath: 'Spec.md'
  }
  const store = {
    workspace: { ...createEmptyWorkspace(), nodes: [note] },
    addNode: vi.fn(),
    updateNode: vi.fn()
  }
  const setSettings = vi.fn()
  return { store, setSettings, ctx: { store: store as any, setSettings } }
}

describe('handleVault', () => {
  it('persists the vault path on connect and clears it on disconnect', async () => {
    const { ctx, setSettings } = makeCtx()
    await handleVault('connect', { path: 'C:\\Notas' }, ctx)
    expect(setSettings).toHaveBeenCalledWith({ obsidianVaultPath: 'C:\\Notas' })
    await handleVault('disconnect', {}, ctx)
    expect(setSettings).toHaveBeenCalledWith({ obsidianVaultPath: '' })
  })

  it('attaches a markdown file as a canvas note', async () => {
    const { ctx, store } = makeCtx()
    await handleVault('attach', { path: 'Relatorio.md', title: 'Relatório', content: 'oi' }, ctx)
    expect(store.addNode).toHaveBeenCalledWith(expect.objectContaining({
      type: 'note', vaultPath: 'Relatorio.md', title: 'Relatório', content: 'oi'
    }))
  })

  it('updates the note linked to a vault path', async () => {
    const { ctx, store } = makeCtx()
    await handleVault('update', { path: 'Spec.md', content: 'novo' }, ctx)
    expect(store.updateNode).toHaveBeenCalledWith('note-1', { content: 'novo' })
  })

  it('imports vault notes without duplicating an existing link', async () => {
    const { ctx, store } = makeCtx()
    await handleVault('import', {
      notes: [
        { path: 'Spec.md', title: 'Spec', preview: 'oi' },
        { path: 'Novo.md', title: 'Novo', preview: 'texto' }
      ]
    }, ctx)
    expect(store.addNode).toHaveBeenCalledTimes(1)
    expect(store.addNode).toHaveBeenCalledWith(expect.objectContaining({
      type: 'note', vaultPath: 'Novo.md', title: 'Novo'
    }))
  })

  it('rejects paths outside the vault', async () => {
    const { ctx, store } = makeCtx()
    await expect(handleVault('attach', { path: '../segredo.md', title: 'X' }, ctx))
      .rejects.toThrow(/vault/i)
    expect(store.addNode).not.toHaveBeenCalled()
  })
})
