import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src/renderer/src', file), 'utf8')
}

describe('Obsidian UI', () => {
  it('exposes vault connection in settings', () => {
    const settingsDialog = source('canvas/SettingsDialog.tsx')
    expect(settingsDialog).toContain('Escolher vault…')
    expect(settingsDialog).toContain('settings-vault-path')
    expect(settingsDialog).toContain('api.vaultPick()')
    expect(settingsDialog).toContain('api.vaultStatus()')
    expect(settingsDialog).toContain('api.vaultOpen()')
  })

  it('offers Obsidian actions on the context toolbar', () => {
    const contextToolbar = source('canvas/ContextToolbar.tsx')
    expect(contextToolbar).toContain('Abrir no Obsidian')
    expect(contextToolbar).toContain('Sincronizar nota')
    expect(contextToolbar).toContain('api.vaultOpen(')
    expect(contextToolbar).toContain('api.vaultRead(')
  })

  it('keeps linked notes in sync with their markdown file', () => {
    const noteNode = source('canvas/NoteNode.tsx')
    expect(noteNode).toContain('api.vaultWrite(note.vaultPath')
    expect(noteNode).toContain('api.vaultRead(note.vaultPath')
    expect(noteNode).toContain('500')
  })

  it('documents the vault and CLI commands in the README', () => {
    const readme = readFileSync(resolve(__dirname, '../README.md'), 'utf8')
    expect(readme).toContain('omaestri obsidian')
    expect(readme).toContain('Obsidian')
  })
})
