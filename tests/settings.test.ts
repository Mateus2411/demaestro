import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS } from '../src/shared/types'
import { normalizeSettings } from '../src/shared/settings'

describe('settings', () => {
  it('has the approved defaults', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      theme: 'light', showGrid: true, terminalFontSize: 13, defaultPreset: 'shell',
      busEnabled: true, allowedOrigins: ['*'], busReplyTimeout: 10000
    })
  })

  it('normalizes invalid settings', () => {
    expect(normalizeSettings({
      theme: 'neon', terminalFontSize: 99, defaultPreset: 'x',
      allowedOrigins: 'https://a.test', busReplyTimeout: -1, showGrid: 'no'
    })).toEqual({
      ...DEFAULT_SETTINGS,
      terminalFontSize: 20, defaultPreset: 'shell', allowedOrigins: ['https://a.test'],
      busReplyTimeout: 100
    })
  })

  it('keeps valid values', () => {
    expect(normalizeSettings({ theme: 'dark', terminalFontSize: 11 }).theme).toBe('dark')
    expect(normalizeSettings({ terminalFontSize: 11 }).terminalFontSize).toBe(11)
  })
})
