import { describe, it, expect } from 'vitest'
import { createEmptyWorkspace } from '../src/shared/workspace'
import {
  createWorkspaceRegistry,
  duplicateWorkspace,
  normalizeWorkspaceRegistry,
  removeWorkspace,
  renameWorkspace,
  resolveStartupWorkspaceId,
  setWorkspaceOpenOnStart,
  toggleStartupNode
} from '../src/shared/workspaces'

describe('registro de workspaces', () => {
  it('cria registro com o workspace atual', () => {
    const ws = createEmptyWorkspace('Principal')
    const reg = createWorkspaceRegistry(ws)
    expect(reg.schemaVersion).toBe(1)
    expect(reg.workspaces).toHaveLength(1)
    expect(reg.activeId).toBe(ws.id)
    expect(reg.workspaces[0].openOnStart).toBe(true)
    expect(reg.workspaces[0].startupNodeIds).toEqual([])
  })

  it('renomeia, duplica e remove mantendo um workspace', () => {
    const ws = createEmptyWorkspace('Principal')
    const reg = createWorkspaceRegistry(ws)
    const renamed = renameWorkspace(reg, ws.id, 'Estudo')
    expect(renamed.workspaces[0].workspace.name).toBe('Estudo')

    const copy = duplicateWorkspace(renamed, ws.id)
    expect(copy.workspaces).toHaveLength(2)
    expect(copy.workspaces[1].workspace.id).not.toBe(ws.id)
    expect(copy.workspaces[1].workspace.name).toBe('Estudo (cópia)')

    const fewer = removeWorkspace(copy, copy.workspaces[1].workspace.id)
    expect(fewer.workspaces).toHaveLength(1)
    expect(removeWorkspace(fewer, ws.id).workspaces).toHaveLength(1)
  })

  it('migra e resolve o id preferido ou o ativo', () => {
    const ws = createEmptyWorkspace('Principal')
    const migrated = normalizeWorkspaceRegistry(null, ws)
    expect(migrated.workspaces[0].workspace.id).toBe(ws.id)
    const copy = duplicateWorkspace(migrated, ws.id)
    expect(resolveStartupWorkspaceId(copy, 'inexistente')).toBe(copy.activeId)
    expect(resolveStartupWorkspaceId(copy, copy.workspaces[1].workspace.id))
      .toBe(copy.workspaces[1].workspace.id)
  })

  it('alterna inicialização de workspace e de nós', () => {
    const ws = createEmptyWorkspace('Principal')
    ws.nodes.push({
      id: 'node-1',
      type: 'note',
      title: 'Nota',
      frame: { x: 0, y: 0, w: 480, h: 320 },
      z: 0,
      content: '',
      stack: null,
      mode: 'edit',
      vaultPath: null
    })
    let reg = createWorkspaceRegistry(ws)
    expect(reg.workspaces[0].startupNodeIds).toEqual(['node-1'])
    reg = setWorkspaceOpenOnStart(reg, ws.id, false)
    expect(reg.workspaces[0].openOnStart).toBe(false)
    reg = toggleStartupNode(reg, ws.id, 'node-1')
    expect(reg.workspaces[0].startupNodeIds).toEqual([])
    reg = toggleStartupNode(reg, ws.id, 'inexistente')
    expect(reg.workspaces[0].startupNodeIds).toEqual([])
    reg = toggleStartupNode(reg, ws.id, 'node-1')
    expect(reg.workspaces[0].startupNodeIds).toEqual(['node-1'])
  })
})
