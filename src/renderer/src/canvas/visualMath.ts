import type { CanvasNode, Viewport } from '@shared/types'

export interface Point {
  x: number
  y: number
}

export interface ScreenSize {
  w: number
  h: number
}

export interface MinimapRect {
  x: number
  y: number
  w: number
  h: number
}

export interface MinimapLayout {
  scale: number
  offsetX: number
  offsetY: number
  nodes: Array<MinimapRect & { id: string }>
  viewportRect: MinimapRect
}

export function gridOpacity(zoom: number): number {
  if (zoom <= 0.25) return 0
  if (zoom >= 0.5) return 1
  return (zoom - 0.25) / 0.25
}

export function effectiveGridOpacity(zoom: number, showGrid: boolean): number {
  return showGrid ? gridOpacity(zoom) : 0
}

export function formatZoom(zoom: number): string {
  return `${Math.round(zoom * 100)}%`
}

export function minimapLayout(
  nodes: CanvasNode[],
  viewport: Viewport,
  width = 168,
  height = 116,
  screen: ScreenSize = { w: window.innerWidth, h: window.innerHeight }
): MinimapLayout {
  const viewportRect: MinimapRect = {
    x: -viewport.x / viewport.zoom,
    y: -viewport.y / viewport.zoom,
    w: screen.w / viewport.zoom,
    h: screen.h / viewport.zoom
  }

  let minX = viewportRect.x
  let minY = viewportRect.y
  let maxX = viewportRect.x + viewportRect.w
  let maxY = viewportRect.y + viewportRect.h
  for (const n of nodes) {
    minX = Math.min(minX, n.frame.x)
    minY = Math.min(minY, n.frame.y)
    maxX = Math.max(maxX, n.frame.x + n.frame.w)
    maxY = Math.max(maxY, n.frame.y + n.frame.h)
  }

  const worldW = Math.max(1, maxX - minX)
  const worldH = Math.max(1, maxY - minY)
  const scale = Math.min(width / worldW, height / worldH)
  const offsetX = (width - worldW * scale) / 2 - minX * scale
  const offsetY = (height - worldH * scale) / 2 - minY * scale

  return {
    scale,
    offsetX,
    offsetY,
    nodes: nodes.map((n) => ({
      id: n.id,
      x: n.frame.x * scale + offsetX,
      y: n.frame.y * scale + offsetY,
      w: Math.max(2, n.frame.w * scale),
      h: Math.max(2, n.frame.h * scale)
    })),
    viewportRect: {
      x: viewportRect.x * scale + offsetX,
      y: viewportRect.y * scale + offsetY,
      w: viewportRect.w * scale,
      h: viewportRect.h * scale
    }
  }
}

export function centerFromMinimap(
  point: Point,
  layout: MinimapLayout,
  viewport: Viewport,
  screen: ScreenSize = { w: window.innerWidth, h: window.innerHeight }
): Viewport {
  const worldX = (point.x - layout.offsetX) / layout.scale
  const worldY = (point.y - layout.offsetY) / layout.scale
  return {
    x: screen.w / 2 - worldX * viewport.zoom,
    y: screen.h / 2 - worldY * viewport.zoom,
    zoom: viewport.zoom
  }
}
