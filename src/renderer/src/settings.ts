import { create } from 'zustand'
import { DEFAULT_SETTINGS } from '@shared/types'
import type { AppSettings } from '@shared/types'

interface SettingsState {
  settings: AppSettings
  setSettings(patch: Partial<AppSettings>): void
}

export const useSettings = create<SettingsState>((set) => ({
  settings: DEFAULT_SETTINGS,
  setSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } }))
}))

export type ThemeBase = 'light' | 'dark'

export const THEME_CACHE_KEY = 'demaestro.theme'

export function resolveThemeBase(
  settings: Pick<AppSettings, 'preset' | 'followSystem' | 'custom'>,
  prefersDark: boolean
): ThemeBase {
  if (settings.followSystem) return prefersDark ? 'dark' : 'light'
  if (settings.preset === 'custom') return settings.custom.base
  return settings.preset === 'dark' || settings.preset === 'nord' || settings.preset === 'contrast'
    ? 'dark'
    : 'light'
}

const CUSTOM_TOKEN_VARS: Array<[keyof AppSettings['custom'], string]> = [
  ['bgCanvas', '--bg-canvas'],
  ['surface', '--surface'],
  ['text', '--text'],
  ['textSecondary', '--text-secondary'],
  ['border', '--border']
]

export function applyTheme(settings: AppSettings): void {
  const root = document.documentElement
  const base = resolveThemeBase(settings, window.matchMedia('(prefers-color-scheme: dark)').matches)
  root.dataset.theme = base
  root.dataset.preset = settings.preset
  root.style.colorScheme = base
  root.style.setProperty('--accent', settings.accent)
  root.style.setProperty('--grid-opacity', settings.showGrid ? '1' : '0')
  if (settings.preset === 'custom') {
    for (const [key, cssVar] of CUSTOM_TOKEN_VARS) {
      root.style.setProperty(cssVar, settings.custom[key])
    }
  } else {
    for (const [, cssVar] of CUSTOM_TOKEN_VARS) root.style.removeProperty(cssVar)
  }
  try {
    localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({
      theme: base,
      preset: settings.preset,
      accent: settings.accent,
      followSystem: settings.followSystem,
      custom: settings.custom
    }))
  } catch {
    // localStorage indisponível: o tema já foi aplicado, o boot cai nos defaults.
  }
}

export function onSystemThemeChange(callback: () => void): () => void {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  const listener = () => callback()
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
