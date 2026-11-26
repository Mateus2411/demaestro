import { describe, it, expect, vi } from 'vitest'
import { handleNote } from '../src/renderer/src/cliHandlers/notes'
import type { StoreState } from '../src/renderer/src/store'

function makeStore() {
  const nodes: any[] = []
  const store: any = {
    workspace: { schemaVersion: 2, id: 'w', name: 'w', nodes, connections: [], viewport: { x: 0, y: 0, zoom: 1 } },
    selectedId: null,
    connectFrom: null,
    setWorkspace: vi.fn(),
    addNode: vi.fn((node: any) => {
      nodes.push(node)
    }),
    updateNode: vi.fn((id: string, patch: any) => {
      const n = nodes.find((n) => n.id === id)
      if (n) Object.assign(n, patch)
    }),
    removeNode: vi.fn((id: string) => {
      const i = nodes.findIndex((n) => n.id === id)
      if (i >= 0) nodes.splice(i, 1)
    }),
    addConnection: vi.fn(),
    removeConnection: vi.fn(),
    setViewport: vi.fn(),
    select: vi.fn(),
    setConnectFrom: vi.fn()
  }
  return store as StoreState
}

describe('notes handler', () => {
  it('create -> list -> show -> update(append) -> delete', async () => {
    const store = makeStore()
    const ctx = { store, sourceTerminalId: 'term-1' }

    const created = await handleNote('create', { title: 'My Note', stack: 'Stack', content: 'hello' }, ctx)
    expect(created).toMatchObject({ title: 'My Note', stack: 'Stack', content: 'hello' })
    expect(typeof created.id).toBe('string')

    const list = await handleNote('list', {}, ctx)
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ id: created.id, title: 'My Note', stack: 'Stack', preview: 'hello' })

    const shown = await handleNote('show', { target: created.id }, ctx)
    expect(shown).toMatchObject({ id: created.id, content: 'hello' })

    const updated = await handleNote('update', { target: created.title, append: 'world' }, ctx)
    expect(updated.content).toBe('hello\nworld')

    const del = await handleNote('delete', { target: created.id }, ctx)
    expect(del).toEqual({ ok: true })

    const list2 = await handleNote('list', {}, ctx)
    expect(list2).toHaveLength(0)
  })

  it('ambiguous title resolution throws', async () => {
    const store = makeStore()
    const ctx = { store, sourceTerminalId: 'term-1' }
    await handleNote('create', { title: 'Dup' }, ctx)
    await handleNote('create', { title: 'Dup' }, ctx)
    await expect(handleNote('show', { target: 'Dup' }, ctx)).rejects.toThrow(/ambiguous/i)
  })

  it('missing target throws', async () => {
    const store = makeStore()
    const ctx = { store, sourceTerminalId: 'term-1' }
    await expect(handleNote('show', { target: 'nope' }, ctx)).rejects.toThrow()
  })
})