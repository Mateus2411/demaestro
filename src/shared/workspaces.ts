import type { Workspace } from './types'
import { createEmptyWorkspace, cryptoRandomId, migrateWorkspace } from './workspace'

export interface WorkspaceRecord {
  workspace: Workspace
  openOnStart: boolean
  startupNodeIds: string[]
}

export interface WorkspaceRegistry {
  schemaVersion: 1
  activeId: string
  workspaces: WorkspaceRecord[]
}

function record(workspace: Workspace, startupNodeIds: string[] = [], openOnStart = true): WorkspaceRecord {
  const ids = new Set(workspace.nodes.map((node) => node.id))
  return {
    workspace,
    openOnStart,
    startupNodeIds: startupNodeIds.filter((id) => ids.has(id))
  }
}

export function createWorkspaceRegistry(fallback: Workspace | null): WorkspaceRegistry {
  const workspace = fallback ?? createEmptyWorkspace()
  return { schemaVersion: 1, activeId: workspace.id, workspaces: [record(workspace, workspace.nodes.map((n) => n.id))] }
}

export function normalizeWorkspaceRegistry(raw: unknown, fallback: Workspace | null): WorkspaceRegistry {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const list = Array.isArray(source.workspaces) ? source.workspaces : []
  const seen = new Set<string>()
  const workspaces: WorkspaceRecord[] = []

  for (const item of list) {
    const value = item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
    const workspace = migrateWorkspace(value.workspace)
    if (seen.has(workspace.id)) continue
    seen.add(workspace.id)
    const startup = Array.isArray(value.startupNodeIds)
      ? value.startupNodeIds.filter((id): id is string => typeof id === 'string')
      : []
    workspaces.push(record(workspace, startup, value.openOnStart !== false))
  }

  if (!workspaces.length) return createWorkspaceRegistry(fallback)
  const preferred = typeof source.activeId === 'string' ? source.activeId : ''
  const activeId = workspaces.some((item) => item.workspace.id === preferred)
    ? preferred
    : workspaces[0].workspace.id
  return { schemaVersion: 1, activeId, workspaces }
}

function updateRecord(
  registry: WorkspaceRegistry,
  id: string,
  change: (item: WorkspaceRecord) => WorkspaceRecord
): WorkspaceRegistry {
  return {
    ...registry,
    workspaces: registry.workspaces.map((item) => item.workspace.id === id ? change(item) : item)
  }
}

export function renameWorkspace(registry: WorkspaceRegistry, id: string, name: string): WorkspaceRegistry {
  const clean = String(name ?? '').trim().slice(0, 80)
  if (!clean) return registry
  return updateRecord(registry, id, (item) => ({
    ...item,
    workspace: { ...item.workspace, name: clean }
  }))
}

export function duplicateWorkspace(registry: WorkspaceRegistry, id: string): WorkspaceRegistry {
  const original = registry.workspaces.find((item) => item.workspace.id === id)
  if (!original) return registry
  const remap = new Map(original.workspace.nodes.map((node) => [node.id, cryptoRandomId()]))
  const copy: Workspace = {
    ...original.workspace,
    id: cryptoRandomId(),
    name: `${original.workspace.name} (cópia)`,
    nodes: original.workspace.nodes.map((node) => ({ ...node, id: remap.get(node.id) ?? cryptoRandomId() })),
    connections: original.workspace.connections
      .filter((connection) => remap.has(connection.from) && remap.has(connection.to))
      .map((connection, index) => ({
        ...connection,
        id: `conn-${cryptoRandomId()}-${index}`,
        from: remap.get(connection.from)!,
        to: remap.get(connection.to)!
      }))
  }
  return {
    ...registry,
    activeId: copy.id,
    workspaces: [
      ...registry.workspaces.map((item) => ({ ...item, openOnStart: false })),
      record(copy, [], true)
    ]
  }
}

export function removeWorkspace(registry: WorkspaceRegistry, id: string): WorkspaceRegistry {
  const remaining = registry.workspaces.filter((item) => item.workspace.id !== id)
  if (remaining.length === registry.workspaces.length) return registry
  if (!remaining.length) return createWorkspaceRegistry(null)
  return {
    ...registry,
    activeId: registry.activeId === id ? remaining[0].workspace.id : registry.activeId,
    workspaces: remaining
  }
}

export function setWorkspaceOpenOnStart(registry: WorkspaceRegistry, id: string, open: boolean): WorkspaceRegistry {
  if (open) {
    return {
      ...registry,
      workspaces: registry.workspaces.map((item) => ({ ...item, openOnStart: item.workspace.id === id }))
    }
  }
  return updateRecord(registry, id, (item) => ({ ...item, openOnStart: false }))
}

export function toggleStartupNode(registry: WorkspaceRegistry, id: string, nodeId: string): WorkspaceRegistry {
  return updateRecord(registry, id, (item) => {
    const exists = item.workspace.nodes.some((node) => node.id === nodeId)
    if (!exists) return item
    const startupNodeIds = item.startupNodeIds.includes(nodeId)
      ? item.startupNodeIds.filter((value) => value !== nodeId)
      : [...item.startupNodeIds, nodeId]
    return { ...item, startupNodeIds }
  })
}

export function resolveStartupWorkspaceId(registry: WorkspaceRegistry, preferredId: string): string {
  const preferred = String(preferredId ?? '')
  if (preferred && registry.workspaces.some((item) => item.workspace.id === preferred)) return preferred
  const flagged = registry.workspaces.find((item) => item.openOnStart)
  if (flagged) return flagged.workspace.id
  return registry.activeId
}
