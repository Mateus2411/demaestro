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

export function applyTheme(settings: AppSettings): void {
  const root = document.documentElement
  root.dataset.theme = settings.theme
  root.style.colorScheme = settings.theme === 'system' ? '' : settings.theme
  root.style.setProperty('--grid-opacity', settings.showGrid ? '1' : '0')
}
