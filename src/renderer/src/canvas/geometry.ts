import type { Frame, Viewport } from '../../../shared/types'

export interface Point {
  x: number
  y: number
}

export function worldFromScreen(p: Point, viewport: Viewport): Point {
  return {
    x: (p.x - viewport.x) / viewport.zoom,
    y: (p.y - viewport.y) / viewport.zoom
  }
}

export function screenFromWorld(p: Point, viewport: Viewport): Point {
  return {
    x: p.x * viewport.zoom + viewport.x,
    y: p.y * viewport.zoom + viewport.y
  }
}

const SNAP_THRESHOLD = 6

function snapAxis(value: number, targets: number[], grid: number): number {
  for (const t of targets) {
    if (Math.abs(value - t) <= SNAP_THRESHOLD) return t
  }
  return Math.round(value / grid) * grid
}

export function snapFrame(frame: Frame, others: Frame[], grid = 8): Frame {
  const xTargets: number[] = []
  const yTargets: number[] = []
  for (const o of others ?? []) {
    xTargets.push(o.x, o.x + o.w)
    yTargets.push(o.y, o.y + o.h)
  }
  return {
    x: snapAxis(frame.x, xTargets, grid),
    y: snapAxis(frame.y, yTargets, grid),
    w: frame.w,
    h: frame.h
  }
}

export function clampZoom(zoom: number, min = 0.2, max = 2.5): number {
  if (zoom < min) return min
  if (zoom > max) return max
  return zoom
}