import { describe, it, expect } from 'vitest'
import { migrateWorkspace } from '../src/shared/workspace'

describe('workspace vault path persistence', () => {
  it('preserva vaultPath de nota vinculada', () => {
    const ws = migrateWorkspace({
      schemaVersion: 2,
      nodes: [
        {
          id: 'n1',
          type: 'note',
          title: 'Nota',
          frame: [[0, 0], [300, 200]],
          z: 1,
          content: 'oi',
          vaultPath: 'Projetos/Nota.md'
        }
      ]
    })
    expect(ws.nodes[0]).toMatchObject({ type: 'note', vaultPath: 'Projetos/Nota.md' })
  })

  it('normaliza nota antiga sem vaultPath para null', () => {
    const ws = migrateWorkspace({ nodes: [{ id: 'n2', type: 'note', content: 'antiga' }] })
    expect((ws.nodes[0] as { vaultPath?: string | null }).vaultPath ?? null).toBeNull()
  })
})
