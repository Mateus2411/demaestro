import type { CanvasNode } from './types'

export type LayerDirection = 'front' | 'back'

/** Returns a new node array with the target moved to the front or back of the z order. */
export function moveLayer(
  nodes: CanvasNode[],
  id: string,
  direction: LayerDirection,
): CanvasNode[] {
  const target = nodes.find((n) => n.id === id)
  if (!target) return nodes

  if (direction === 'front') {
    const max = Math.max(0, ...nodes.map((n) => n.z))
    return nodes.map((n) => (n.id === id ? { ...n, z: max + 1 } : n))
  }

  const lowest = Math.min(0, ...nodes.map((n) => n.z))
  const offset = 1 - lowest
  return nodes.map((n) => ({
    ...n,
    z: n.id === id ? (lowest - 1) + offset : n.z + offset,
  }))
}
