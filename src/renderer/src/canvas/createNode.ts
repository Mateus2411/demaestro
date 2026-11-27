import {
  DEFAULT_NOTE_H,
  DEFAULT_NOTE_W,
  DEFAULT_PORTAL_H,
  DEFAULT_PORTAL_W,
  DEFAULT_TERMINAL_H,
  DEFAULT_TERMINAL_W
} from '@shared/types'
import type { CanvasNode, NodeType, PresetId, Viewport } from '@shared/types'
import { cryptoRandomId } from '@shared/workspace'
import { worldFromScreen } from './geometry'
import { useWorkspace } from '../store'

export interface Point {
  x: number
  y: number
}

export interface CreateNodeOptions {
  title?: string
  preset?: PresetId
  cwd?: string | null
  content?: string
  url?: string
  vaultPath?: string | null
}

const SIZES: Record<NodeType, { w: number; h: number }> = {
  terminal: { w: DEFAULT_TERMINAL_W, h: DEFAULT_TERMINAL_H },
  note: { w: DEFAULT_NOTE_W, h: DEFAULT_NOTE_H },
  portal: { w: DEFAULT_PORTAL_W, h: DEFAULT_PORTAL_H }
}

const DEFAULT_TITLES: Record<NodeType, string> = {
  terminal: 'Terminal',
  note: 'Nota',
  portal: 'Portal'
}

export function nextTitle(prefix: string, nodes: CanvasNode[], type: NodeType): string {
  return `${prefix} ${nodes.filter((n) => n.type === type).length + 1}`
}

export function topZ(nodes: CanvasNode[]): number {
  return Math.max(0, ...nodes.map((n) => n.z))
}

export function createCanvasNode(
  type: NodeType,
  nodes: CanvasNode[],
  viewport: Viewport,
  opts: CreateNodeOptions = {},
  center: Point = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
): CanvasNode {
  const world = worldFromScreen(center, viewport)
  const { w, h } = SIZES[type]
  const frame = { x: world.x - w / 2, y: world.y - h / 2, w, h }
  const id = cryptoRandomId()
  const z = topZ(nodes) + 1
  const title = opts.title ?? nextTitle(DEFAULT_TITLES[type], nodes, type)

  if (type === 'terminal') {
    return {
      id, type, title, frame, z,
      preset: opts.preset ?? 'shell',
      cwd: opts.cwd ?? null,
      status: 'starting'
    }
  }
  if (type === 'note') {
    return {
      id, type, title, frame, z,
      content: opts.content ?? '',
      stack: opts.vaultPath ? 'Obsidian' : null,
      mode: opts.vaultPath ? 'preview' : 'edit',
      vaultPath: opts.vaultPath ?? null
    }
  }
  return {
    id, type, title, frame, z,
    url: opts.url ?? 'https://example.com'
  }
}

/** Creates a centered node and selects it, using the live workspace state. */
export function addCanvasNode(type: NodeType, opts: CreateNodeOptions = {}): CanvasNode {
  const store = useWorkspace.getState()
  const node = createCanvasNode(type, store.workspace.nodes, store.workspace.viewport, opts)
  store.addNode(node)
  store.select(node.id)
  return node
}

export function duplicateNode(node: CanvasNode, nodes: CanvasNode[]): CanvasNode {
  const id = cryptoRandomId()
  const frame = { ...node.frame, x: node.frame.x + 24, y: node.frame.y + 24 }
  const z = topZ(nodes) + 1
  if (node.type === 'terminal') {
    return { ...node, id, frame, z }
  }
  if (node.type === 'note') {
    return { ...node, id, frame, z }
  }
  return { ...node, id, frame, z }
}
