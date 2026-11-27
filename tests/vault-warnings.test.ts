import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { SettingsDialog } from '../src/renderer/src/canvas/SettingsDialog'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src', file), 'utf8')
}

describe('avisos de vault', () => {
  it('mostra aviso de vault não selecionado no diálogo de configurações', () => {
    const html = renderToStaticMarkup(createElement(SettingsDialog, { open: true, onClose: () => {} }))
    expect(html).toContain('Nenhum vault selecionado')
    expect(html).toContain('role="alert"')
  })

  it('cobre os textos de aviso em todos os pontos de contato', () => {
    expect(source('renderer/src/canvas/SettingsDialog.tsx')).toContain('Nenhum vault selecionado')
    expect(source('renderer/src/canvas/SettingsDialog.tsx')).toContain('role="alert"')
    expect(source('renderer/src/canvas/SettingsDialog.tsx')).toContain('Pasta Markdown comum')
    expect(source('renderer/src/canvas/NoteNode.tsx')).toContain('Vault não conectado')
    expect(source('renderer/src/canvas/NoteNode.tsx')).toContain('demaestro:open-settings')
    expect(source('main/obsidian.ts')).toContain('Nenhum vault selecionado')
    expect(source('renderer/src/styles.css')).toContain('.vault-callout')
  })
})
