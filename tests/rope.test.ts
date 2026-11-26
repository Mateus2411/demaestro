import { describe, it, expect } from 'vitest'
import { createRope, stepRope, ropePath } from '@renderer/canvas/rope'

describe('rope', () => {
  it('ropePath starts at first point and ends at last point', () => {
    const rope = createRope({ x: 0, y: 0 }, { x: 100, y: 0 })
    const path = ropePath(rope)
    expect(path.startsWith('M 0 0')).toBe(true)
    const last = rope.points[rope.points.length - 1]
    expect(path.trim().endsWith(`${last.x} ${last.y}`)).toBe(true)
  })

  it('segments stay within 1% of rest after 60 steps', () => {
    const rope = createRope({ x: 0, y: 0 }, { x: 200, y: 0 })
    const rest = rope.rest
    const first = { x: rope.points[0].x, y: rope.points[0].y }
    const last = { x: rope.points[rope.points.length - 1].x, y: rope.points[rope.points.length - 1].y }
    for (let i = 0; i < 60; i++) stepRope(rope, 1 / 60)
    for (let i = 0; i < rope.points.length - 1; i++) {
      const a = rope.points[i]
      const b = rope.points[i + 1]
      const len = Math.hypot(b.x - a.x, b.y - a.y)
      expect(Math.abs(len - rest) / rest).toBeLessThan(0.01)
    }
    // extremidades não se movem
    expect(rope.points[0].x).toBe(first.x)
    expect(rope.points[0].y).toBe(first.y)
    expect(rope.points[rope.points.length - 1].x).toBe(last.x)
    expect(rope.points[rope.points.length - 1].y).toBe(last.y)
  })
})