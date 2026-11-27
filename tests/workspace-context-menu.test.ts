import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const code = readFileSync(
  resolve(__dirname, '../src/renderer/src/canvas/SettingsDialog.tsx'),
  'utf8'
)

describe('menu de contexto de workspaces', () => {
  it('abre no item e usa o workspace clicado', () => {
    expect(code).toContain('onContextMenu=')
    expect(code).toContain('id: item.workspace.id')
    expect(code).toContain('workspace-context-menu')
    expect(code).toContain('Abrir workspace')
    expect(code).toContain('Criar novo workspace')
    expect(code).toContain('Renomear…')
    expect(code).toContain('Duplicar')
    expect(code).toContain('Excluir')
    expect(code).toContain('Abrir ao iniciar')
  })

  it('fecha com Esc, clique fora e após ação', () => {
    expect(code).toContain("'demaestro:close-workspace-menu'")
    expect(code).toContain("document.addEventListener('mousedown'")
    expect(code).toContain('setWorkspaceMenu(null)')
  })
})
