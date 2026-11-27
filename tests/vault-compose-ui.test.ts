import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { VaultComposeDialog } from '../src/renderer/src/canvas/VaultComposeDialog'
import { QuickActions } from '../src/renderer/src/canvas/QuickActions'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src/renderer/src', file), 'utf8')
}

describe('composer de nota no vault', () => {
  it('oferece árvore de pastas, título, conteúdo e chat com IA', () => {
    const html = renderToStaticMarkup(createElement(VaultComposeDialog, { open: true, onClose: () => {} }))
    expect(html).toContain('aria-label="Editor de nota no vault"')
    expect(html).toContain('class="dialog-mark"')
    expect(html).toContain('Vault · Obsidian')
    expect(html).toContain('class="dialog-path"')
    expect(html).toContain('note-column-count')
    expect(html).toContain('vault-chat-empty')
    expect(html).toContain('id="vault-compose-folder"')
    expect(html).toContain('aria-label="Pastas do vault"')
    expect(html).toContain('id="vault-note-path"')
    expect(html).toContain('id="vault-compose-title"')
    expect(html).toContain('id="vault-compose-content"')
    expect(html).toContain('id="vault-chat-log"')
    expect(html).toContain('id="vault-chat-input"')
    expect(html).toContain('id="vault-chat-send"')
    expect(html).toContain('Aplicar resposta')
    expect(html).toContain('Pedir revisão à IA')
    expect(html).toContain('Criar nota no vault')
    expect(html).toContain('Nenhum vault selecionado')
  })

  it('carrega a árvore, valida o caminho e cria nota vinculada', () => {
    const compose = source('canvas/VaultComposeDialog.tsx')
    expect(compose).toContain("from './VaultTree'")
    expect(compose).not.toContain('function TreeBranch(')
    expect(compose).toContain('buildVaultTree(')
    expect(compose).toContain('noteDestinationPath(')
    expect(compose).toContain("setSourcePath('')")
    expect(compose).toContain('vault-compose-folder')
    expect(compose).toContain('vault-note-path')
    expect(compose).toContain('vault-chat-log')
    expect(compose).toContain('vault-compose-response')
    expect(compose).toContain('api.vaultList()')
    expect(compose).toContain('api.vaultWrite(')
    expect(compose).toContain('api.vaultRead(')
    expect(compose).toContain('api.ask(')
    expect(compose).toContain('Pastas do vault:')
    expect(compose).toContain('Posso adicionar esta nota ao vault? Está boa assim? Sugira ajustes.')
    expect(compose).toContain('isSafeVaultPath(relative)')
    expect(compose).toContain('vaultPath: relative')
    expect(compose).toContain('updateNode(nodeId')
    expect(compose).toContain('demaestro:open-settings')
  })

  it('mantém o cabeçalho de conteúdo escopado ao editor', () => {
    const css = source('styles.css')
    expect(css).toContain('.note-workspace .note-field-head')
    expect(css).toContain('.note-workspace .note-field-head .note-column-count')
    expect(css).not.toContain('\n.note-field-head')
  })

  it('expõe a ação no dock sem mexer na toolbar principal', () => {
    const quick = source('canvas/QuickActions.tsx')
    expect(quick).toContain('Nota no vault')
    expect(quick).toContain('demaestro:open-vault-compose')
    const app = source('App.tsx')
    expect(app).toContain('demaestro:open-vault-compose')
    expect(app).toContain('<QuickActions />')
    const createNode = source('canvas/createNode.ts')
    expect(createNode).toContain('vaultPath?: string | null')
    expect(createNode).toContain('vaultPath: opts.vaultPath ?? null')
    const readme = readFileSync(resolve(__dirname, '../README.md'), 'utf8')
    expect(readme).toContain('Nota no vault')
  })
})
