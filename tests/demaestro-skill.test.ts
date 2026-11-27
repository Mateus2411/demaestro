import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const skill = readFileSync(resolve(root, 'skills/demaestro/SKILL.md'), 'utf8')
const manifest = JSON.parse(readFileSync(resolve(root, 'skills/demaestro/manifest.json'), 'utf8'))

describe('pacote de instruções da IA', () => {
  it('tem nome e descrição', () => {
    expect(manifest.name).toBe('demaestro')
    expect(manifest.description.length).toBeGreaterThan(10)
  })

  it('documenta comandos e canais IPC', () => {
    expect(skill).toContain('demaestro:create-terminal')
    expect(skill).toContain('workspace:save')
    expect(skill).toContain('pty:create')
  })

  it('documenta regras de segurança', () => {
    expect(skill.toLowerCase()).toContain('segurança')
    expect(skill).toContain('allowedOrigins')
  })

  it('é instalado junto com o CLI no instalador', () => {
    const yml = readFileSync(resolve(root, 'electron-builder.yml'), 'utf8')
    expect(yml).toMatch(/from:\s*skills\s*\n\s*to:\s*skills/)
    expect(yml).toMatch(/from:\s*cli\s*\n\s*to:\s*cli/)
  })
})
