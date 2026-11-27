import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultExplorerDialog } from '../src/renderer/src/canvas/VaultExplorerDialog'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src/renderer/src', file), 'utf8')
}

describe('explorador da vault', () => {
  it('renderiza busca, árvore e ações de edição', () => {
    const html = renderToStaticMarkup(createElement(VaultExplorerDialog, { open: true, onClose: () => {} }))
    expect(html).toContain('aria-label="Explorador da vault"')
    expect(html).toContain('Vault · Explorador')
    expect(html).toContain('vault-explorer-stats')
    expect(html).toContain('vault-explorer-status')
    expect(html).toContain('vault-explorer-empty')
    expect(html).toContain('id="vault-explorer-search"')
    expect(html).toContain('id="vault-explorer-tree"')
    expect(html).toContain('Selecione uma nota na árvore para editar.')
    expect(html).toContain('Salvar alterações')
    expect(html).toContain('Abrir no Obsidian')
  })

  it('carrega pastas, filtra notas e salva alterações no arquivo', () => {
    const explorer = source('canvas/VaultExplorerDialog.tsx')
    expect(explorer).toContain('api.vaultStatus()')
    expect(explorer).toContain('api.vaultList()')
    expect(explorer).toContain('api.vaultFolders()')
    expect(explorer).toContain('api.vaultRead(')
    expect(explorer).toContain('api.vaultWrite(')
    expect(explorer).toContain('api.vaultOpen(selectedPath)')
    expect(explorer).toContain('buildVaultTree(')
    expect(explorer).toContain('query.trim().toLowerCase()')
    expect(explorer).toContain('notes.filter(')
    expect(explorer).toContain('disabled={!selectedPath || !dirty || saving}')
    expect(explorer).toContain('Alterações não salvas')
  })

  it('mantém as novas regras do explorador escopadas', () => {
    const css = source('styles.css')
    for (const selector of [
      'vault-explorer-stats',
      'vault-explorer-status',
      'vault-explorer-empty',
      'vault-explorer-state'
    ]) {
      expect(css).toContain(`.vault-explorer .${selector}`)
      expect(css).not.toContain(`\n.${selector}`)
    }
  })

  it('abre pelo dock, pela paleta e pelo App', () => {
    expect(source('canvas/QuickActions.tsx')).toContain('demaestro:open-vault-explorer')
    expect(source('canvas/QuickActions.tsx')).toContain('Explorador da vault')
    expect(source('canvas/commands.ts')).toContain("event: 'demaestro:open-vault-explorer'")
    expect(source('App.tsx')).toContain('demaestro:open-vault-explorer')
    expect(source('App.tsx')).toContain('<VaultExplorerDialog')
    const css = readFileSync(resolve(__dirname, '../src/renderer/src/styles.css'), 'utf8')
    expect(css).toContain('.vault-explorer')
    const readme = readFileSync(resolve(__dirname, '../README.md'), 'utf8')
    expect(readme).toContain('Explorador da vault')
  })
})
