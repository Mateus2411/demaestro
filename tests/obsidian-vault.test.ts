import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { ObsidianVault } from '../src/main/obsidian'

describe('ObsidianVault', () => {
  let tmp = ''

  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'demaestro-vault-'))
  })

  afterEach(() => {
    fs.rmSync(tmp, { recursive: true, force: true })
  })

  it('resolves only existing directories as vault roots', () => {
    const vault = new ObsidianVault(() => tmp, vi.fn())
    expect(vault.resolveRoot(tmp)).toBe(path.resolve(tmp))
    expect(vault.resolveRoot(path.join(tmp, 'nao-existe'))).toBeNull()
    const file = path.join(tmp, 'arquivo.txt')
    fs.writeFileSync(file, 'x')
    expect(vault.resolveRoot(file)).toBeNull()
  })

  it('reports a plain markdown folder and detects a real vault', () => {
    const vault = new ObsidianVault(() => tmp, vi.fn())
    expect(vault.status()).toMatchObject({ connected: true, path: path.resolve(tmp), vault: false })
    fs.mkdirSync(path.join(tmp, '.obsidian'))
    expect(vault.status().vault).toBe(true)
  })

  it('refuses paths that escape the configured root', () => {
    const vault = new ObsidianVault(() => tmp, vi.fn())
    expect(() => vault.write('../fora.md', 'x')).toThrow(/vault/i)
    expect(() => vault.read('/etc/passwd')).toThrow(/vault/i)
  })

  it('writes, reads, lists and searches markdown notes', () => {
    const vault = new ObsidianVault(() => tmp, vi.fn())
    vault.write('Projetos/Nota.md', '# Nota\n\nconteúdo')
    expect(vault.read('Projetos/Nota.md')).toContain('conteúdo')
    expect(vault.list().map((n) => n.path)).toContain('Projetos/Nota.md')
    expect(vault.search('conteúdo').map((n) => n.path)).toContain('Projetos/Nota.md')
  })

  it('skips the .obsidian folder when listing notes', () => {
    const vault = new ObsidianVault(() => tmp, vi.fn())
    fs.mkdirSync(path.join(tmp, '.obsidian'))
    fs.writeFileSync(path.join(tmp, '.obsidian', 'app.md'), 'interno')
    vault.write('Visível.md', 'texto')
    expect(vault.list().map((n) => n.path)).toEqual(['Visível.md'])
  })

  it('lists real folders and skips hidden ones', () => {
    fs.mkdirSync(path.join(tmp, 'Projetos', 'Sub'), { recursive: true })
    fs.mkdirSync(path.join(tmp, '.obsidian'))
    expect(new ObsidianVault(() => tmp, vi.fn()).folders()).toEqual(['Projetos', 'Projetos/Sub'])
  })

  it('opens a note through an obsidian URL only', () => {
    const opened: string[] = []
    const vault = new ObsidianVault(() => tmp, (url) => opened.push(url))
    vault.write('Projetos/Nota.md', 'texto')
    const url = vault.open('Projetos/Nota.md')
    expect(url).toMatch(/^obsidian:\/\/open\?vault=/)
    expect(url).toContain('file=')
    expect(opened).toEqual([url])
  })
})
