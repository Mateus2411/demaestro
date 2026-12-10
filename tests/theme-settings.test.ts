import { describe, it, expect } from 'vitest'
import { DEFAULT_CUSTOM_THEME, DEFAULT_SETTINGS } from '../src/shared/types'
import { normalizeSettings } from '../src/shared/settings'

describe('theme settings', () => {
  it('migra theme legado para preset + followSystem', () => {
    expect(normalizeSettings({ theme: 'dark' })).toMatchObject({ preset: 'dark', followSystem: false })
    expect(normalizeSettings({ theme: 'light' })).toMatchObject({ preset: 'light', followSystem: false })
    expect(normalizeSettings({ theme: 'system' })).toMatchObject({ preset: 'light', followSystem: true })
  })

  it('preserva os demais campos ao migrar', () => {
    const out = normalizeSettings({ theme: 'system', terminalFontSize: 15, cloudUrl: 'https://x.test' })
    expect(out).toMatchObject({ preset: 'light', followSystem: true, terminalFontSize: 15, cloudUrl: 'https://x.test' })
  })

  it('rejeita preset e accent inválidos', () => {
    expect(normalizeSettings({ preset: 'neon' }).preset).toBe('light')
    for (const accent of ['red', '#12345', '#gggggg', '', 42]) {
      expect(normalizeSettings({ accent }).accent).toBe(DEFAULT_SETTINGS.accent)
    }
    expect(normalizeSettings({ accent: '#FF0000' }).accent).toBe('#ff0000')
  })

  it('followSystem ligado força preset light', () => {
    expect(normalizeSettings({ preset: 'nord', followSystem: true })).toMatchObject({ preset: 'light', followSystem: true })
  })

  it('valida o tema personalizado', () => {
    expect(normalizeSettings({ custom: null }).custom).toEqual(DEFAULT_CUSTOM_THEME)
    expect(normalizeSettings({ custom: { base: 'neon', bgCanvas: '#fff' } }).custom).toEqual(DEFAULT_CUSTOM_THEME)
    const ok = { base: 'dark', bgCanvas: '#101010', surface: '#181818', text: '#f5f5f5', textSecondary: '#c0c0c0', border: '#303030' }
    expect(normalizeSettings({ preset: 'custom', custom: ok }).custom).toEqual(ok)
  })
})
