import { DEFAULT_CUSTOM_THEME, DEFAULT_SETTINGS, PRESET_IDS } from './types'
import { normalizeVaultPath } from './obsidian'
import type { AppSettings, CustomThemeTokens, PresetId, ThemePresetId } from './types'

const THEME_PRESETS: ThemePresetId[] = ['light', 'dark', 'nord', 'solarized', 'contrast', 'custom']
const LEGACY_THEME_PRESETS: Record<string, ThemePresetId> = { light: 'light', dark: 'dark', system: 'light' }
const HEX_COLOR = /^#[0-9a-f]{6}$/i

function normalizeHex(value: unknown): string | null {
  return typeof value === 'string' && HEX_COLOR.test(value) ? value.toLowerCase() : null
}

function normalizeCustomTheme(raw: unknown): CustomThemeTokens {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CUSTOM_THEME }
  const value = raw as Record<string, unknown>
  const base = value.base === 'dark' ? 'dark' : value.base === 'light' ? 'light' : null
  const bgCanvas = normalizeHex(value.bgCanvas)
  const surface = normalizeHex(value.surface)
  const text = normalizeHex(value.text)
  const textSecondary = normalizeHex(value.textSecondary)
  const border = normalizeHex(value.border)
  if (!base || !bgCanvas || !surface || !text || !textSecondary || !border) {
    return { ...DEFAULT_CUSTOM_THEME }
  }
  return { base, bgCanvas, surface, text, textSecondary, border }
}

export function boundedNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value === 'string' && !value.trim()) return fallback
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

function normalizeOrigins(value: unknown, explicit: boolean): string[] {
  let list: string[]
  if (Array.isArray(value)) {
    list = value.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter(Boolean)
  } else if (typeof value === 'string') {
    list = value.split(/[\n,]/).map((v) => v.trim()).filter(Boolean)
  } else {
    return [...DEFAULT_SETTINGS.allowedOrigins]
  }
  return list.length ? list : (explicit ? [] : [...DEFAULT_SETTINGS.allowedOrigins])
}

export function normalizeSettings(raw: unknown): AppSettings {
  const value = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const presetCandidate = typeof value.preset === 'string' ? value.preset : ''
  const legacyTheme = typeof value.theme === 'string' ? value.theme : ''
  let preset: ThemePresetId = THEME_PRESETS.includes(presetCandidate as ThemePresetId)
    ? (presetCandidate as ThemePresetId)
    : LEGACY_THEME_PRESETS[legacyTheme] ?? DEFAULT_SETTINGS.preset
  const followSystem = legacyTheme === 'system'
    ? true
    : (typeof value.followSystem === 'boolean' ? value.followSystem : false)
  if (followSystem) preset = 'light'
  const accent = normalizeHex(value.accent) ?? DEFAULT_SETTINGS.accent
  const custom = normalizeCustomTheme(value.custom)
  const defaultPreset = PRESET_IDS.includes(value.defaultPreset as PresetId)
    ? (value.defaultPreset as PresetId)
    : DEFAULT_SETTINGS.defaultPreset
  const explicitOrigins = Object.prototype.hasOwnProperty.call(value, 'allowedOrigins')

  return {
    preset,
    accent,
    followSystem,
    custom,
    showGrid: typeof value.showGrid === 'boolean' ? value.showGrid : DEFAULT_SETTINGS.showGrid,
    terminalFontSize: boundedNumber(value.terminalFontSize, 10, 20, DEFAULT_SETTINGS.terminalFontSize),
    defaultPreset,
    busEnabled: typeof value.busEnabled === 'boolean' ? value.busEnabled : DEFAULT_SETTINGS.busEnabled,
    allowedOrigins: normalizeOrigins(value.allowedOrigins, explicitOrigins),
    busReplyTimeout: boundedNumber(value.busReplyTimeout, 100, 60000, DEFAULT_SETTINGS.busReplyTimeout),
    pageControlEnabled: typeof value.pageControlEnabled === 'boolean'
      ? value.pageControlEnabled
      : DEFAULT_SETTINGS.pageControlEnabled,
    pageActionTimeout: boundedNumber(value.pageActionTimeout, 500, 30000, DEFAULT_SETTINGS.pageActionTimeout),
    obsidianVaultPath: normalizeVaultPath(value.obsidianVaultPath),
    startupWorkspaceId: typeof value.startupWorkspaceId === 'string' ? value.startupWorkspaceId.trim() : '',
    cloudUrl: typeof value.cloudUrl === 'string' ? value.cloudUrl.trim() : '',
    cloudEmail: typeof value.cloudEmail === 'string' ? value.cloudEmail.trim() : '',
    cloudToken: typeof value.cloudToken === 'string' ? value.cloudToken.trim() : '',
    updateUrl: typeof value.updateUrl === 'string' ? value.updateUrl.trim() : '',
    autoCheckEnabled: typeof value.autoCheckEnabled === 'boolean'
      ? value.autoCheckEnabled
      : DEFAULT_SETTINGS.autoCheckEnabled
  }
}
