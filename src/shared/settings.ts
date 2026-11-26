import { DEFAULT_SETTINGS, PRESET_IDS } from './types'
import type { AppSettings, PresetId, ThemeMode } from './types'

const THEMES: ThemeMode[] = ['light', 'dark', 'system']

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

function normalizeOrigins(value: unknown): string[] {
  if (Array.isArray(value)) {
    const list = value.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter(Boolean)
    return list.length ? list : [...DEFAULT_SETTINGS.allowedOrigins]
  }
  if (typeof value === 'string') {
    const list = value.split(/[\n,]/).map((v) => v.trim()).filter(Boolean)
    return list.length ? list : [...DEFAULT_SETTINGS.allowedOrigins]
  }
  return [...DEFAULT_SETTINGS.allowedOrigins]
}

export function normalizeSettings(raw: unknown): AppSettings {
  const value = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const theme = THEMES.includes(value.theme as ThemeMode) ? (value.theme as ThemeMode) : DEFAULT_SETTINGS.theme
  const defaultPreset = PRESET_IDS.includes(value.defaultPreset as PresetId)
    ? (value.defaultPreset as PresetId)
    : DEFAULT_SETTINGS.defaultPreset

  return {
    theme,
    showGrid: typeof value.showGrid === 'boolean' ? value.showGrid : DEFAULT_SETTINGS.showGrid,
    terminalFontSize: clamp(value.terminalFontSize, 10, 20, DEFAULT_SETTINGS.terminalFontSize),
    defaultPreset,
    busEnabled: typeof value.busEnabled === 'boolean' ? value.busEnabled : DEFAULT_SETTINGS.busEnabled,
    allowedOrigins: normalizeOrigins(value.allowedOrigins),
    busReplyTimeout: clamp(value.busReplyTimeout, 100, 60000, DEFAULT_SETTINGS.busReplyTimeout)
  }
}
