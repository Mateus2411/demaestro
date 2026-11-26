import { describe, it, expect, beforeEach } from 'vitest'
import { useWorkspace } from '../src/renderer/src/store'
import { createEmptyWorkspace } from '../src/shared/workspace'
import type { CanvasNode } from '../src/shared/types'

const node = (id: string, z: number): CanvasNode => ({
  id,
  type: 'note',
  title: id,
  frame: { x: 0, y: 0, w: 100, h: 100 },
  z,
  content: '',
  stack: null,
  mode: 'edit'
})

describe('workspace store visual behavior', () => {
  beforeEach(() => {
    useWorkspace.setState({
      workspace: { ...createEmptyWorkspace(), nodes: [node('a', 1), node('b', 2)] },
      selectedId: null,
      connectFrom: null
    })
  })

  it('brings the selected node to the front', () => {
    useWorkspace.getState().select('a')
    const nodes = useWorkspace.getState().workspace.nodes
    expect(nodes.find((n) => n.id === 'a')?.z).toBe(3)
    expect(nodes.find((n) => n.id === 'b')?.z).toBe(2)
    expect(useWorkspace.getState().selectedId).toBe('a')
  })

  it('keeps frames untouched when clearing the selection', () => {
    useWorkspace.getState().select(null)
    expect(useWorkspace.getState().workspace.nodes.map((n) => n.z)).toEqual([1, 2])
    expect(useWorkspace.getState().selectedId).toBeNull()
  })
})
