import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '..', file), 'utf8')
}

describe('persistência do registro de workspaces', () => {
  it('registra canais e métodos de API', () => {
    const main = source('src/main/workspaces.ts')
    expect(main).toContain("'workspaces.json'")
    expect(main).toContain("'workspaces.tmp'")
    expect(main).toContain("'workspace:load'")
    expect(main).toContain("'workspaces:save'")

    const bridge = source('src/preload/index.ts')
    expect(bridge).toContain("'workspaces:load'")
    expect(bridge).toContain("'workspaces:save'")

    const api = source('src/renderer/src/api.ts')
    expect(api).toContain('workspacesLoad(): Promise<WorkspaceRegistry>')
    expect(api).toContain('workspacesSave(registry: WorkspaceRegistry): Promise<void>')
  })
})
