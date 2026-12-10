import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { DEFAULT_SETTINGS } from '../src/shared/types'
import { normalizeSettings } from '../src/shared/settings'

const root = resolve(__dirname, '..')

describe('configurações de nuvem', () => {
  it('tem defaults vazios', () => {
    expect(DEFAULT_SETTINGS.cloudUrl).toBe('')
    expect(DEFAULT_SETTINGS.cloudEmail).toBe('')
    expect(DEFAULT_SETTINGS.cloudToken).toBe('')
  })

  it('normaliza campos de nuvem como texto sem alterar os demais', () => {
    const normalized = normalizeSettings({
      ...DEFAULT_SETTINGS,
      cloudUrl: '  https://nuvem.example  ',
      cloudEmail: '  user@example.com ',
      cloudToken: '  token-abc '
    })
    expect(normalized.cloudUrl).toBe('https://nuvem.example')
    expect(normalized.cloudEmail).toBe('user@example.com')
    expect(normalized.cloudToken).toBe('token-abc')
    expect(normalized.preset).toBe(DEFAULT_SETTINGS.preset)
  })

  it('usa defaults quando os campos não são strings', () => {
    const normalized = normalizeSettings({ cloudUrl: 42, cloudEmail: null, cloudToken: {} })
    expect(normalized.cloudUrl).toBe('')
    expect(normalized.cloudEmail).toBe('')
    expect(normalized.cloudToken).toBe('')
  })

  it('mantém configurações antigas sem os campos', () => {
    const { cloudUrl: _url, cloudEmail: _email, cloudToken: _token, ...legacy } = DEFAULT_SETTINGS
    const normalized = normalizeSettings(legacy)
    expect(normalized.cloudUrl).toBe('')
    expect(normalized.preset).toBe(DEFAULT_SETTINGS.preset)
  })

  it('o tipo AppSettings declara os campos de nuvem', () => {
    const source = readFileSync(resolve(root, 'src/shared/types.ts'), 'utf8')
    expect(source).toContain('cloudUrl: string')
    expect(source).toContain('cloudEmail: string')
    expect(source).toContain('cloudToken: string')
  })
})
