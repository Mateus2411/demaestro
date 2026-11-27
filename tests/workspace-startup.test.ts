import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src/renderer/src', file), 'utf8')
}

describe('abertura seletiva de workspaces', () => {
  it('store expõe os nós que devem iniciar', () => {
    const code = source('store.ts')
    expect(code).toContain('startupNodeIds: string[]')
    expect(code).toContain('setStartupNodeIds(ids: string[]): void')
    expect(code).toContain('startupNodeIds: [],')
  })

  it('app resolve o workspace inicial e reage à ativação', () => {
    const code = source('App.tsx')
    expect(code).toContain('workspacesLoad()')
    expect(code).toContain('resolveStartupWorkspaceId(')
    expect(code).toContain('startupWorkspaceId')
    expect(code).toContain("'demaestro:activate-workspace'")
    expect(code).toContain('setStartupNodeIds(')
    expect(code).toContain("id?: string")
  })

  it('terminal só cria PTY quando marcado para iniciar', () => {
    const code = source('canvas/TerminalNode.tsx')
    expect(code).toContain('startupNodeIds')
    expect(code).toContain('Iniciar terminal')
    expect(code).toContain('demaestro:start-terminal')
    expect(code).toContain('ptyCreate(')
  })
})
