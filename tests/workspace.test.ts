import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('electron', () => ({
  app: { getPath: () => 'C:\\tmp\\userData' },
}))

vi.mock('fs', () => ({
  existsSync: vi.fn(() => false),
  readFileSync: vi.fn(() => ''),
  writeFileSync: vi.fn(),
  renameSync: vi.fn(),
}))

import * as fs from 'fs'
import { createEmptyWorkspace, migrateWorkspace } from '../src/shared/workspace'
import { loadWorkspace, saveWorkspace } from '../src/main/workspace'

describe('createEmptyWorkspace', () => {
  it('schemaVersion 2, arrays vazios, viewport zoom 1', () => {
    const ws = createEmptyWorkspace()
    expect(ws.schemaVersion).toBe(2)
    expect(ws.nodes).toEqual([])
    expect(ws.connections).toEqual([])
    expect(ws.viewport.zoom).toBe(1)
  })
})

describe('migrateWorkspace', () => {
  it('normaliza frame no formato [[x,y],[w,h]]', () => {
    const raw = {
      schemaVersion: 1,
      nodes: [
        { id: 'n1', type: 'terminal', title: 'T', frame: [[10, 20], [300, 200]], z: 5 },
      ],
      connections: [],
      viewport: { x: 0, y: 0, zoom: 2 },
    }
    const ws = migrateWorkspace(raw)
    expect(ws.schemaVersion).toBe(2)
    expect(ws.nodes[0].frame).toEqual({ x: 10, y: 20, w: 300, h: 200 })
  })

  it('aceita schemaVersion 1 e retorna v2', () => {
    const raw = { schemaVersion: 1, name: 'Legacy' }
    const ws = migrateWorkspace(raw)
    expect(ws.schemaVersion).toBe(2)
    expect(ws.name).toBe('Legacy')
    expect(ws.nodes).toEqual([])
    expect(ws.connections).toEqual([])
  })
})

describe('loadWorkspace', () => {
  beforeEach(() => {
    vi.mocked(fs.existsSync).mockReturnValue(false)
    vi.mocked(fs.readFileSync).mockReturnValue('')
  })

  it('retorna workspace vazio quando arquivo ausente', async () => {
    const ws = await loadWorkspace()
    expect(ws.schemaVersion).toBe(2)
    expect(ws.nodes).toEqual([])
  })

  it('retorna workspace vazio em JSON invalido', async () => {
    vi.mocked(fs.existsSync).mockReturnValue(true)
    vi.mocked(fs.readFileSync).mockReturnValue('{ invalid json')
    const ws = await loadWorkspace()
    expect(ws.schemaVersion).toBe(2)
    expect(ws.nodes).toEqual([])
  })
})

describe('saveWorkspace atomico', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('escreve .tmp e renomeia', async () => {
    const ws = createEmptyWorkspace()
    await saveWorkspace(ws)
    expect(fs.writeFileSync).toHaveBeenCalledTimes(1)
    expect(fs.renameSync).toHaveBeenCalledTimes(1)

    const writeArgs = vi.mocked(fs.writeFileSync).mock.calls[0]
    const renameArgs = vi.mocked(fs.renameSync).mock.calls[0]

    expect(String(writeArgs[0])).toContain('.tmp')
    expect(String(renameArgs[0])).toContain('.tmp')
    expect(String(renameArgs[1])).toContain('workspace.json')
  })
})