import { describe, it, expect } from 'vitest'
import { resolveThemeBase } from '../src/renderer/src/settings'
import { DEFAULT_CUSTOM_THEME } from '../src/shared/types'

const custom = (base: 'light' | 'dark') => ({ ...DEFAULT_CUSTOM_THEME, base })

describe('resolveThemeBase', () => {
  it('respeita presets de paleta fixa', () => {
    for (const preset of ['dark', 'nord', 'contrast'] as const) {
      expect(resolveThemeBase({ preset, followSystem: false, custom: DEFAULT_CUSTOM_THEME }, false)).toBe('dark')
    }
    for (const preset of ['light', 'solarized'] as const) {
      expect(resolveThemeBase({ preset, followSystem: false, custom: DEFAULT_CUSTOM_THEME }, true)).toBe('light')
    }
  })

  it('custom usa a base explícita, não o canvas', () => {
    expect(resolveThemeBase({ preset: 'custom', followSystem: false, custom: custom('dark') }, false)).toBe('dark')
    expect(resolveThemeBase({ preset: 'custom', followSystem: false, custom: custom('light') }, true)).toBe('light')
  })

  it('followSystem vence o preset e segue o SO', () => {
    expect(resolveThemeBase({ preset: 'nord', followSystem: true, custom: DEFAULT_CUSTOM_THEME }, true)).toBe('dark')
    expect(resolveThemeBase({ preset: 'nord', followSystem: true, custom: DEFAULT_CUSTOM_THEME }, false)).toBe('light')
  })
})
