import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import { createEmptyWorkspace, migrateWorkspace } from '../shared/workspace'
import type { Workspace } from '../shared/types'

function workspaceFile(): string {
  return path.join(app.getPath('userData'), 'workspace.json')
}

export async function loadWorkspace(): Promise<Workspace> {
  const file = workspaceFile()
  try {
    if (!fs.existsSync(file)) {
      return createEmptyWorkspace()
    }
    const raw = fs.readFileSync(file, 'utf-8')
    if (!raw.trim()) {
      return createEmptyWorkspace()
    }
    return migrateWorkspace(JSON.parse(raw))
  } catch (error) {
    console.error('Failed to load workspace:', error)
    return createEmptyWorkspace()
  }
}

export async function saveWorkspace(ws: Workspace): Promise<void> {
  const file = workspaceFile()
  const tmp = `${file}.tmp`
  const data = JSON.stringify(ws, null, 2)
  fs.writeFileSync(tmp, data, 'utf-8')
  fs.renameSync(tmp, file)
}