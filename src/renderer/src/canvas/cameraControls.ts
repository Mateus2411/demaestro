import type { Viewport } from '../../../shared/types'
import { clampZoom, worldFromScreen } from './geometry'

export interface CameraKeys {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
  zoomIn: boolean
  zoomOut: boolean
  fast: boolean
}

export interface KeyVelocity {
  x: number
  y: number
}

export function velocityFromKeys(keys: CameraKeys): KeyVelocity {
  let x = 0
  let y = 0
  if (keys.left) x -= 1
  if (keys.right) x += 1
  if (keys.up) y -= 1
  if (keys.down) y += 1
  const len = Math.hypot(x, y)
  if (len > 0) {
    x /= len
    y /= len
  }
  const speed = keys.fast ? 2.5 : 1
  return { x: x * speed, y: y * speed }
}

export function panViewport(
  viewport: Viewport,
  vx: number,
  vy: number,
  dt: number,
  speedPxPerSec: number
): Viewport {
  return {
    ...viewport,
    x: viewport.x - vx * speedPxPerSec * dt,
    y: viewport.y - vy * speedPxPerSec * dt
  }
}

export function zoomViewport(
  viewport: Viewport,
  cursor: { x: number; y: number },
  direction: number,
  dt: number,
  rate: number
): Viewport {
  const factor = Math.exp(direction * rate * dt)
  const newZoom = clampZoom(viewport.zoom * factor)
  if (newZoom === viewport.zoom) return viewport
  const world = worldFromScreen(cursor, viewport)
  return {
    x: cursor.x - world.x * newZoom,
    y: cursor.y - world.y * newZoom,
    zoom: newZoom
  }
}

export const CAMERA_PAN_SPEED_PX_PER_SEC = 1000
export const CAMERA_ZOOM_RATE = 1.6