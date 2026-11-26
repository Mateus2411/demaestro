import { describe, it, expect } from 'vitest'
import type { CanvasNode, Viewport } from '../src/shared/types'
import {
  DEFAULT_NOTE_H,
  DEFAULT_NOTE_W,
  DEFAULT_PORTAL_H,
  DEFAULT_PORTAL_W,
  DEFAULT_TERMINAL_H,
  DEFAULT_TERMINAL_W
} from '../src/shared/types'
import { createCanvasNode, duplicateNode, nextTitle } from '../src/renderer/src/canvas/createNode'

const viewport: Viewport = { x: 0, y: 0, zoom: 1 }
const center = { x: 800, y: 600 }

describe('node factory', () => {
  it('creates a terminal centered on the screen point', () => {
    const node = createCanvasNode('terminal', [], viewport, {}, center)
    expect(node.type).toBe('terminal')
    expect(node.frame).toEqual({
      x: center.x - DEFAULT_TERMINAL_W / 2,
      y: center.y - DEFAULT_TERMINAL_H / 2,
      w: DEFAULT_TERMINAL_W,
      h: DEFAULT_TERMINAL_H
    })
    expect(node.title).toBe('Terminal 1')
  })

  it('creates notes and portals with their own sizes and defaults', () => {
    const note = createCanvasNode('note', [], viewport, {}, center)
    const portal = createCanvasNode('portal', [], viewport, {}, center)
    expect(note.frame.w).toBe(DEFAULT_NOTE_W)
    expect(note.frame.h).toBe(DEFAULT_NOTE_H)
    expect(portal.frame.w).toBe(DEFAULT_PORTAL_W)
    expect(portal.frame.h).toBe(DEFAULT_PORTAL_H)
    expect(note).toMatchObject({ content: '', mode: 'edit' })
    expect(portal).toMatchObject({ url: 'https://example.com' })
  })

  it('accounts for pan and zoom when placing a node', () => {
    const node = createCanvasNode('note', [], { x: 100, y: 50, zoom: 2 }, {}, center)
    expect(node.frame.x).toBe((center.x - 100) / 2 - DEFAULT_NOTE_W / 2)
    expect(node.frame.y).toBe((center.y - 50) / 2 - DEFAULT_NOTE_H / 2)
  })

  it('numbers new nodes after existing ones', () => {
    const nodes = [createCanvasNode('note', [], viewport, {}, center)]
    expect(nextTitle('Nota', nodes, 'note')).toBe('Nota 2')
    expect(nextTitle('Portal', nodes, 'portal')).toBe('Portal 1')
  })

  it('duplicates a node with a new id, +24/+24 offset and same content', () => {
    const original = createCanvasNode('note', [], viewport, { title: 'Ideia', content: '# oi' }, center)
    const copy = duplicateNode(original, [original])
    expect(copy.id).not.toBe(original.id)
    expect(copy.frame).toEqual({ ...original.frame, x: original.frame.x + 24, y: original.frame.y + 24 })
    expect(copy).toMatchObject({ type: 'note', title: 'Ideia', content: '# oi', mode: original.mode, z: original.z + 1 })
  })
})
