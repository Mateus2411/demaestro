import type { CanvasNode, Connection, PresetId, Viewport, Workspace } from './types'
import { PRESETS } from './types'

export function createEmptyWorkspace(name = 'My Workspace'): Workspace {
  return {
    schemaVersion: 2,
    id: cryptoRandomId(),
    name,
    nodes: [],
    connections: [],
    viewport: { x: 0, y: 0, zoom: 1 }
  }
}

export function cryptoRandomId(): string {
  const g = globalThis as unknown as { crypto?: { randomUUID?: () => string } }
  if (g.crypto?.randomUUID) return g.crypto.randomUUID()
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
}

function normalizeFrame(raw: unknown): { x: number; y: number; w: number; h: number } {
  const fallback = { x: 0, y: 0, w: 480, h: 320 }
  if (!raw) return fallback
  if (Array.isArray(raw)) {
    const origin = Array.isArray(raw[0]) ? raw[0] : [0, 0]
    const size = Array.isArray(raw[1]) ? raw[1] : [480, 320]
    return { x: Number(origin[0]) || 0, y: Number(origin[1]) || 0, w: Number(size[0]) || 480, h: Number(size[1]) || 320 }
  }
  const f = raw as Record<string, unknown>
  return {
    x: Number(f.x) || 0,
    y: Number(f.y) || 0,
    w: Number(f.w ?? f.width) || 480,
    h: Number(f.h ?? f.height) || 320
  }
}

function isValidPreset(value: unknown): boolean {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PRESETS, value)
}

function normalizeNode(raw: Record<string, unknown>, index: number): CanvasNode {
  const type = (raw.type as CanvasNode['type']) ?? 'terminal'
  const base = {
    id: String(raw.id ?? `node-${index}`),
    title: String(raw.title ?? raw.name ?? `Node ${index + 1}`),
    frame: normalizeFrame(raw.frame),
    z: Number(raw.z ?? raw.zIndex ?? index) || index
  }
  if (type === 'note') {
    return {
      ...base,
      type: 'note',
      content: String(raw.content ?? ''),
      vaultPath: typeof raw.vaultPath === 'string' && raw.vaultPath ? raw.vaultPath : null,
      stack: (raw.stack as string | null) ?? null,
      mode: (raw.mode as 'edit' | 'preview') ?? 'edit'
    }
  }
  if (type === 'portal') {
    return { ...base, type: 'portal', url: String(raw.url ?? 'https://example.com') }
  }
  return {
    ...base,
    type: 'terminal',
    preset: isValidPreset(raw.preset) ? (raw.preset as PresetId) : 'shell',
    cwd: (raw.cwd as string | null) ?? null,
    status: 'idle'
  }
}

/** Accepts schemaVersion 1 or 2 and always returns a usable v2 workspace. */
export function migrateWorkspace(raw: unknown): Workspace {
  const source = (raw ?? {}) as Record<string, unknown>
  const nodesRaw = Array.isArray(source.nodes) ? (source.nodes as Record<string, unknown>[]) : []
  const connectionsRaw = Array.isArray(source.connections) ? (source.connections as Record<string, unknown>[]) : []
  const viewportRaw = (source.viewport ?? {}) as Record<string, unknown>

  const nodes = nodesRaw.map(normalizeNode)
  const connections: Connection[] = connectionsRaw
    .map((c, i) => ({
      id: String(c.id ?? `conn-${i}`),
      from: String(c.from ?? c.source ?? ''),
      to: String(c.to ?? c.target ?? '')
    }))
    .filter((c) => c.from && c.to)

  const viewport: Viewport = {
    x: Number(viewportRaw.x) || 0,
    y: Number(viewportRaw.y) || 0,
    zoom: Number(viewportRaw.zoom) > 0 ? Number(viewportRaw.zoom) : 1
  }

  return {
    schemaVersion: 2,
    id: String(source.id ?? cryptoRandomId()),
    name: String(source.name ?? 'My Workspace'),
    nodes,
    connections,
    viewport
  }
}
