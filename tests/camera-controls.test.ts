import { describe, expect, it } from 'vitest'
import {
  velocityFromKeys,
  panViewport,
  zoomViewport
} from '../src/renderer/src/canvas/cameraControls'

describe('cameraControls', () => {
  it('velocidade diagonal é normalizada', () => {
    const v = velocityFromKeys({ up: true, down: false, left: false, right: true, zoomIn: false, zoomOut: false, fast: false })
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 5)
  })

  it('shift multiplica velocidade por 2.5', () => {
    const v = velocityFromKeys({ up: true, down: false, left: false, right: false, zoomIn: false, zoomOut: false, fast: true })
    expect(v.y).toBeCloseTo(-2.5, 5)
  })

  it('sem teclas, velocidade zero', () => {
    const v = velocityFromKeys({ up: false, down: false, left: false, right: false, zoomIn: false, zoomOut: false, fast: false })
    expect(v.x).toBe(0)
    expect(v.y).toBe(0)
  })

  it('panViewport move o viewport na direção oposta', () => {
    const vp = { x: 10, y: 20, zoom: 1 }
    const next = panViewport(vp, 1, 0, 0.5, 1000)
    expect(next.x).toBe(10 - 500)
    expect(next.y).toBe(20)
    expect(next.zoom).toBe(1)
  })

  it('zoomViewport ancora no cursor', () => {
    const vp = { x: 0, y: 0, zoom: 1 }
    const cursor = { x: 100, y: 100 }
    const next = zoomViewport(vp, cursor, 1, 0.1, 1.6)
    // cursor world point stays the same
    const worldBefore = { x: (cursor.x - vp.x) / vp.zoom, y: (cursor.y - vp.y) / vp.zoom }
    const worldAfter = { x: (cursor.x - next.x) / next.zoom, y: (cursor.y - next.y) / next.zoom }
    expect(worldAfter.x).toBeCloseTo(worldBefore.x, 5)
    expect(worldAfter.y).toBeCloseTo(worldBefore.y, 5)
  })
})