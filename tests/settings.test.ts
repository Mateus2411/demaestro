import { describe, it, expect } from 'vitest'
import { DEFAULT_CUSTOM_THEME, DEFAULT_SETTINGS } from '../src/shared/types'
import { boundedNumber, normalizeSettings } from '../src/shared/settings'

describe('settings', () => {
  it('has the approved defaults', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      preset: 'light', accent: '#0a84ff', followSystem: false, custom: DEFAULT_CUSTOM_THEME,
      showGrid: true, terminalFontSize: 13, defaultPreset: 'shell',
      busEnabled: true, allowedOrigins: ['*'], busReplyTimeout: 10000,
      pageControlEnabled: true, pageActionTimeout: 5000, obsidianVaultPath: '', startupWorkspaceId: '',
      cloudUrl: '', cloudEmail: '', cloudToken: '',
      updateUrl: '', autoCheckEnabled: true
    })
  })

  it('normalizes invalid settings', () => {
    expect(normalizeSettings({
      preset: 'neon', terminalFontSize: 99, defaultPreset: 'x',
      allowedOrigins: 'https://a.test', busReplyTimeout: -1, showGrid: 'no'
    })).toEqual({
      ...DEFAULT_SETTINGS,
      terminalFontSize: 20, defaultPreset: 'shell', allowedOrigins: ['https://a.test'],
      busReplyTimeout: 100
    })
  })

  it('keeps valid values', () => {
    expect(normalizeSettings({ theme: 'dark', terminalFontSize: 11 }).preset).toBe('dark')
    expect(normalizeSettings({ terminalFontSize: 11 }).terminalFontSize).toBe(11)
  })

  it('treats an explicitly empty allowlist as no allowed origins', () => {
    expect(normalizeSettings({ allowedOrigins: [] }).allowedOrigins).toEqual([])
    expect(normalizeSettings({ allowedOrigins: '  \n ' }).allowedOrigins).toEqual([])
    expect(normalizeSettings({}).allowedOrigins).toEqual(['*'])
  })

  it('clamps numbers without turning an empty field into zero', () => {
    expect(boundedNumber('', 10, 20, 13)).toBe(13)
    expect(boundedNumber('abc', 10, 20, 13)).toBe(13)
    expect(boundedNumber('3', 10, 20, 13)).toBe(10)
    expect(boundedNumber('99', 10, 20, 13)).toBe(20)
    expect(boundedNumber('17', 10, 20, 13)).toBe(17)
  })

  it('normalizes page control settings', () => {
    expect(normalizeSettings({ pageControlEnabled: 'no', pageActionTimeout: 1 }))
      .toMatchObject({ pageControlEnabled: true, pageActionTimeout: 500 })
    expect(normalizeSettings({ pageControlEnabled: false, pageActionTimeout: 9999 }).pageActionTimeout).toBe(9999)
    expect(normalizeSettings({ pageActionTimeout: 99999 }).pageActionTimeout).toBe(30000)
  })

  it('normalizes the Obsidian vault path', () => {
    expect(normalizeSettings({ obsidianVaultPath: '  "C:\\Vault"  ' }).obsidianVaultPath).toBe('C:\\Vault')
    expect(normalizeSettings({ obsidianVaultPath: 42 }).obsidianVaultPath).toBe('')
  })
})
