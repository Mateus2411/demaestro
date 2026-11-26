import { describe, it, expect } from 'vitest'
import { worldFromScreen, snapFrame, clampZoom } from '../src/renderer/src/canvas/geometry'

describe('geometry', () => {
  it('worldFromScreen', () => {
    expect(worldFromScreen({ x: 100, y: 50 }, { x: -200, y: -100, zoom: 2 })).toEqual({ x: 150, y: 75 })
  })

  it('snapFrame aligns to grid', () => {
    expect(snapFrame({ x: 10, y: 10, w: 100, h: 100 }, [], 8)).toEqual({ x: 8, y: 8, w: 100, h: 100 })
  })

  it('snapFrame aligns to neighbor edge within 6px', () => {
    expect(snapFrame({ x: 14, y: 14, w: 100, h: 100 }, [{ x: 20, y: 20, w: 100, h: 100 }], 8)).toEqual({ x: 20, y: 20, w: 100, h: 100 })
  })

  it('clampZoom limits', () => {
    expect(clampZoom(0.1)).toBe(0.2)
    expect(clampZoom(3)).toBe(2.5)
    expect(clampZoom(1.5)).toBe(1.5)
  })
})