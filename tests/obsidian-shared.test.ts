import { describe, it, expect } from 'vitest'
import {
  isSafeVaultFolderPath,
  isSafeVaultPath,
  normalizeVaultPath,
  previewFromMarkdown,
  titleFromVaultPath,
  vaultNotePath
} from '../src/shared/obsidian'

describe('obsidian shared helpers', () => {
  it('normalizes a vault path coming from settings', () => {
    expect(normalizeVaultPath('  "C:\\Notas"  ')).toBe('C:\\Notas')
  })

  it('turns a node title into a safe markdown filename', () => {
    expect(vaultNotePath('Reunião: plano/A*B')).toBe('Reunião-plano-A-B.md')
  })

  it('falls back to a readable filename for an empty title', () => {
    expect(vaultNotePath('   ')).toBe('Nota.md')
  })

  it('accepts safe relative markdown paths', () => {
    expect(isSafeVaultPath('Projetos/Nota.md')).toBe(true)
  })

  it('rejects paths that could leave the vault', () => {
    const invalid = [
      '../Nota.md',
      '/etc/passwd',
      'C:\\Vault\\Nota.md',
      '.obsidian/config.md',
      'Nota.txt',
      'a/../../b.md',
      ''
    ]
    for (const candidate of invalid) {
      expect(isSafeVaultPath(candidate)).toBe(false)
    }
  })

  it('accepts safe relative folder paths', () => {
    expect(isSafeVaultFolderPath('Projetos/Sub')).toBe(true)
  })

  it('rejects folder paths that could leave the vault', () => {
    const invalid = ['', '../x', 'a/../b', '/x', 'C:\\x', '.obsidian', 'a/.git/b']
    for (const candidate of invalid) {
      expect(isSafeVaultFolderPath(candidate)).toBe(false)
    }
  })

  it('derives a readable title from a vault path', () => {
    expect(titleFromVaultPath('Projetos/minha-nota.md')).toBe('minha nota')
  })

  it('makes a compact preview from markdown', () => {
    expect(previewFromMarkdown('# Título\n\nTexto **importante**')).toBe('Título Texto importante')
  })
})
