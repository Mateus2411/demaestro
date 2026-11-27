import * as fs from 'fs'
import * as path from 'path'
import { app, ipcMain } from 'electron'
import type { Workspace } from '../shared/types'
import type { WorkspaceRegistry } from '../shared/workspaces'
import { normalizeWorkspaceRegistry } from '../shared/workspaces'
import { loadWorkspace as loadLegacyWorkspace } from './workspace'

function registryFile(): string {
  return path.join(app.getPath('userData'), 'workspaces.json')
}

function registryTmp(): string {
  return path.join(app.getPath('userData'), 'workspaces.tmp')
}

export async function loadRegistry(): Promise<WorkspaceRegistry> {
  const file = registryFile()
  try {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, 'utf-8')
      if (raw.trim()) return normalizeWorkspaceRegistry(JSON.parse(raw), await loadLegacyWorkspace())
    }
  } catch (error) {
    console.error('Failed to load workspaces:', error)
  }
  const registry = normalizeWorkspaceRegistry(null, await loadLegacyWorkspace())
  await saveRegistry(registry)
  return registry
}

export async function saveRegistry(registry: WorkspaceRegistry): Promise<void> {
  const tmp = registryTmp()
  fs.writeFileSync(tmp, JSON.stringify(normalizeWorkspaceRegistry(registry, null), null, 2), 'utf-8')
  fs.renameSync(tmp, registryFile())
}

export async function loadWorkspace(id?: string): Promise<Workspace> {
  const registry = await loadRegistry()
  const selected = id
    ? registry.workspaces.find((item) => item.workspace.id === id)
    : registry.workspaces.find((item) => item.workspace.id === registry.activeId)
  return (selected ?? registry.workspaces[0]).workspace
}

export async function saveWorkspace(ws: Workspace): Promise<void> {
  const registry = await loadRegistry()
  let found = false
  const workspaces = registry.workspaces.map((item) => {
    if (item.workspace.id !== ws.id) return item
    found = true
    return { ...item, workspace: ws }
  })
  if (!found) workspaces.push({ workspace: ws, openOnStart: false, startupNodeIds: ws.nodes.map((node) => node.id) })
  await saveRegistry({ ...registry, workspaces })
}

export function registerWorkspaceIpc(onSaved?: (ws: Workspace) => void): void {
  ipcMain.handle('workspace:load', (_event, id?: unknown) => loadWorkspace(typeof id === 'string' ? id : undefined))
  ipcMain.handle('workspace:save', async (_event, ws: Workspace) => {
    await saveWorkspace(ws)
    onSaved?.(ws)
  })
  ipcMain.handle('workspaces:load', () => loadRegistry())
  ipcMain.handle('workspaces:save', (_event, registry: WorkspaceRegistry) => saveRegistry(registry))
}
