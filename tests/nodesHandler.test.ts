import { describe, it, expect, vi } from 'vitest'
import { handleNode } from '../src/renderer/src/cliHandlers/nodes'
import { createEmptyWorkspace } from '../src/shared/workspace'
import type { CanvasNode } from '../src/shared/types'

function makeStore(nodes: CanvasNode[]) {
  const updateNode = vi.fn()
  return { updateNode, workspace: { ...createEmptyWorkspace(), nodes } }
}

const terminal: CanvasNode = {
  id: 't1', type: 'terminal', title: 'B', frame: { x: 0, y: 0, w: 300, h: 200 }, z: 1,
  preset: 'opencode', cwd: null, status: 'idle'
}

describe('handleNode rename', () => {
  it('normalizes the title and updates the matching node', async () => {
    const store = makeStore([terminal])
    const result = await handleNode('rename', { target: 't1', name: '  Orques\ttrador  ' }, {
      store: store as any, sourceTerminalId: 'caller'
    })
    expect(result).toEqual({ id: 't1', type: 'terminal', title: 'Orques trador', previousTitle: 'B' })
    expect(store.updateNode).toHaveBeenCalledWith('t1', { title: 'Orques trador' })
  })

  it('defaults the target to the calling terminal', async () => {
    const store = makeStore([terminal])
    const result = await handleNode('rename', { name: 'Searcher' }, {
      store: store as any, sourceTerminalId: 't1'
    })
    expect(result.title).toBe('Searcher')
    expect(store.updateNode).toHaveBeenCalledWith('t1', { title: 'Searcher' })
  })

  it('rejects empty names and ambiguous targets without touching the store', async () => {
    const store = makeStore([terminal, { ...terminal, id: 't2', title: 'B' }])
    await expect(handleNode('rename', { target: 't1', name: '   ' }, {
      store: store as any, sourceTerminalId: 'caller'
    })).rejects.toThrow(/nome inválido/)
    await expect(handleNode('rename', { target: 'b', name: 'Orquestrador' }, {
      store: store as any, sourceTerminalId: 'caller'
    })).rejects.toThrow(/ambíguo/)
    expect(store.updateNode).not.toHaveBeenCalled()
  })

  it('does not write when the title is unchanged', async () => {
    const store = makeStore([terminal])
    const result = await handleNode('rename', { target: 't1', name: 'B' }, {
      store: store as any, sourceTerminalId: 'caller'
    })
    expect(result.previousTitle).toBe('B')
    expect(store.updateNode).not.toHaveBeenCalled()
  })
})
