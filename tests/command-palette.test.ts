import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { filterCommands } from '../src/renderer/src/canvas/commands'
import { isCommandPaletteShortcut } from '../src/shared/shortcuts'
import { CommandPalette } from '../src/renderer/src/canvas/CommandPalette'

describe('command palette', () => {
  it('filtra comandos por nome sem diferenciar caixa', () => {
    expect(filterCommands('VAU').map((c) => c.id)).toEqual(['vault-compose', 'vault-explorer'])
    expect(filterCommands('explorador').map((c) => c.id)).toEqual(['vault-explorer'])
  })

  it('detecta Ctrl+K e Cmd+K', () => {
    expect(isCommandPaletteShortcut({ ctrlKey: true, key: 'k' })).toBe(true)
    expect(isCommandPaletteShortcut({ metaKey: true, key: 'K' })).toBe(true)
    expect(isCommandPaletteShortcut({ key: 'k' })).toBe(false)
  })

  it('renderiza campo, lista e atalhos', () => {
    const html = renderToStaticMarkup(createElement(CommandPalette, { open: true, onClose: () => {} }))
    expect(html).toContain('id="command-palette-input"')
    expect(html).toContain('aria-label="Paleta de comandos"')
    expect(html).toContain('Nota no vault')
    expect(html).toContain('Explorador da vault')
    expect(html).toContain('Ctrl+K')
  })

  it('abre a paleta depois do guard de campos de texto', () => {
    const app = readFileSync(resolve(__dirname, '../src/renderer/src/App.tsx'), 'utf8')
    expect(app.indexOf('isCommandPaletteShortcut(event)'))
      .toBeGreaterThan(app.indexOf('isTextEntryTarget(event.target)'))
  })
})
