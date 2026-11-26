import { describe, it, expect } from 'vitest'
import type { CanvasNode } from '../src/shared/types'
import { createCanvasNode } from '../src/renderer/src/canvas/createNode'
import {
  centerFromMinimap,
  formatZoom,
  gridOpacity,
  minimapLayout
} from '../src/renderer/src/canvas/visualMath'

const viewport = { x: 0, y: 0, zoom: 1 }
const screen = { w: 800, h: 600 }

describe('canvas visual math', () => {
  it('fades the grid out below half zoom', () => {
    expect(gridOpacity(0.2)).toBe(0)
    expect(gridOpacity(0.375)).toBeCloseTo(0.5)
    expect(gridOpacity(0.5)).toBe(1)
    expect(gridOpacity(1)).toBe(1)
  })

  it('formats zoom as an integer percentage', () => {
    expect(formatZoom(1)).toBe('100%')
    expect(formatZoom(0.375)).toBe('38%')
    expect(formatZoom(2.5)).toBe('250%')
  })

  it('lays out nodes and viewport inside the minimap', () => {
    const node = createCanvasNode('note', [], viewport, {}, { x: 400, y: 300 })
    const layout = minimapLayout([node], viewport, 168, 116, screen)
    expect(layout.scale).toBeCloseTo(Math.min(168 / 800, 116 / 600))
    expect(layout.viewportRect.x).toBeCloseTo(layout.offsetX)
    expect(layout.viewportRect.y).toBeCloseTo(layout.offsetY)
    expect(layout.viewportRect.w).toBeCloseTo(800 * layout.scale)
    expect(layout.nodes[0]).toMatchObject({ id: node.id })
    expect(layout.nodes[0].x).toBeCloseTo(node.frame.x * layout.scale + layout.offsetX)
    expect(layout.nodes[0].w).toBeCloseTo(node.frame.w * layout.scale)
  })

  it('centers the viewport when the minimap is clicked', () => {
    const layout = minimapLayout([], viewport, 168, 116, screen)
    const next = centerFromMinimap({ x: 84, y: 58 }, layout, viewport, screen)
    expect(next.zoom).toBe(1)
    expect(next.x).toBeCloseTo(screen.w / 2 - (84 - layout.offsetX) / layout.scale)
    expect(next.y).toBeCloseTo(screen.h / 2 - (58 - layout.offsetY) / layout.scale)
  })
})
