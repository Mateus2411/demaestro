import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { COMMANDS, filterCommands, getCommands, registerCommands } from '../src/renderer/src/canvas/commands'
import { isCommandPaletteShortcut } from '../src/shared/shortcuts'
import { CommandPalette } from '../src/renderer/src/canvas/CommandPalette'

describe('command palette', () => {
  it('filtra comandos por nome sem diferenciar caixa e por fuzzy', () => {
    expect(filterCommands('VAU').map((c) => c.id)).toContain('vault-compose')
    expect(filterCommands('VAU').map((c) => c.id)).toContain('vault-explorer')
    expect(filterCommands('explorador').map((c) => c.id)).toEqual(['vault-explorer'])
    expect(filterCommands('ntvt').map((c) => c.id)).toContain('vault-compose')
  })

  it('detecta Ctrl+P e Cmd+P e ignora Ctrl+K', () => {
    expect(isCommandPaletteShortcut({ ctrlKey: true, key: 'p' })).toBe(true)
    expect(isCommandPaletteShortcut({ metaKey: true, key: 'P' })).toBe(true)
    expect(isCommandPaletteShortcut({ ctrlKey: true, key: 'k' })).toBe(false)
    expect(isCommandPaletteShortcut({ key: 'p' })).toBe(false)
  })

  it('renderiza campo, categorias, ícones e atalhos', () => {
    const html = renderToStaticMarkup(createElement(CommandPalette, { open: true, onClose: () => {} }))
    expect(html).toContain('id="command-palette-input"')
    expect(html).toContain('Search commands, actions and settings...')
    expect(html).toContain('aria-label="Paleta de comandos"')
    expect(html).toContain('Nota no vault')
    expect(html).toContain('Explorador da vault')
    expect(html).toContain('Ctrl+P')
    expect(html).toContain('>General<')
    expect(html).toContain('>Workspace<')
    expect(html).toContain('>Settings<')
    expect(html).toContain('palette-item-icon')
  })

  it('expõe comandos por categoria e permite registro dinâmico', () => {
    const ids = new Set(COMMANDS.map((command) => command.id))
    expect(ids.has('new-terminal')).toBe(true)
    expect(ids.has('new-portal')).toBe(true)
    expect(ids.has('settings-theme')).toBe(true)
    const dispose = registerCommands([{ id: 'plugin-hello', label: 'Plugin hello', hint: 'Comando de plugin', category: 'General', icon: 'search', event: 'plugin:hello' }])
    expect(getCommands().some((command) => command.id === 'plugin-hello')).toBe(true)
    dispose()
    expect(getCommands().some((command) => command.id === 'plugin-hello')).toBe(false)
  })

  it('abre a paleta depois do guard de campos de texto', () => {
    const app = readFileSync(resolve(__dirname, '../src/renderer/src/App.tsx'), 'utf8')
    expect(app.indexOf('isCommandPaletteShortcut(event)'))
      .toBeGreaterThan(app.indexOf('isTextEntryTarget(event.target)'))
  })
})
