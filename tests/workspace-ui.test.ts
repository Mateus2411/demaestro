import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { SettingsDialog } from '../src/renderer/src/canvas/SettingsDialog'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src/renderer/src', file), 'utf8')
}

describe('gerenciador de workspaces', () => {
  it('mostra a lista e as ações abaixo da pasta configurada', () => {
    const html = renderToStaticMarkup(createElement(SettingsDialog, { open: true, onClose: () => {} }))
    expect(html).toContain('id="settings-vault-path"')
    expect(html).toContain('id="settings-workspaces"')
    expect(html).toContain('id="workspace-list"')
    expect(html).toContain('id="workspace-new"')
    expect(html).toContain('id="workspace-rename"')
    expect(html).toContain('id="workspace-duplicate"')
    expect(html).toContain('id="workspace-delete"')
    expect(html).toContain('id="workspace-activate"')
    expect(html).toContain('id="workspace-startup-id"')
    expect(html).toContain('id="workspace-startup-list"')
    expect(html).toContain('O que abrir neste workspace')
  })

  it('carrega, salva e ativa pelo registro compartilhado', () => {
    const code = source('canvas/SettingsDialog.tsx')
    expect(code).toContain('api.workspacesLoad()')
    expect(code).toContain('api.workspacesSave(')
    expect(code).toContain("'demaestro:activate-workspace'")
    expect(code).toContain('renameWorkspace(')
    expect(code).toContain('duplicateWorkspace(')
    expect(code).toContain('removeWorkspace(')
    expect(code).toContain('setWorkspaceOpenOnStart(')
    expect(code).toContain('toggleStartupNode(')
  })
})
