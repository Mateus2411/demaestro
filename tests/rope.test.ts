import { describe, it, expect } from 'vitest'
import * as ropeModule from '@renderer/canvas/rope'
import type { Rope } from '@renderer/canvas/rope'

const { createRope, stepRope, ropePath } = ropeModule
const setRopeEndpoints = (rope: Rope, from: { x: number; y: number }, to: { x: number; y: number }) =>
  (ropeModule as unknown as {
    setRopeEndpoints(r: Rope, a: { x: number; y: number }, b: { x: number; y: number }): void
  }).setRopeEndpoints(rope, from, to)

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

  it('começa com sag suave', () => {
    const rope = createRope({ x: 0, y: 0 }, { x: 200, y: 0 })
    const sag = Math.max(...rope.points.map((p) => p.y))
    expect(sag).toBeLessThanOrEqual(16)
  })

  it('mantém o afundamento limitado após 120 passos', () => {
    const rope = createRope({ x: 0, y: 0 }, { x: 200, y: 0 })
    for (let i = 0; i < 120; i++) stepRope(rope, 1 / 60)
    const sag = Math.max(...rope.points.map((p) => p.y))
    expect(sag).toBeLessThan(20)
    expect(rope.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true)
  })

  it('atualiza as pontas sem recriar os pontos internos', () => {
    const rope = createRope({ x: 0, y: 0 }, { x: 200, y: 0 })
    for (let i = 0; i < 30; i++) stepRope(rope, 1 / 60)
    const interior = rope.points.slice(1, -1)
    setRopeEndpoints(rope, { x: 0, y: 0 }, { x: 400, y: 0 })
    expect(rope.from).toEqual({ x: 0, y: 0 })
    expect(rope.to).toEqual({ x: 400, y: 0 })
    expect(rope.rest).toBeCloseTo(20, 5)
    rope.points.slice(1, -1).forEach((p, i) => expect(p).toBe(interior[i]))
    for (let i = 0; i < 60; i++) stepRope(rope, 1 / 60)
    expect(rope.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true)
  })
})