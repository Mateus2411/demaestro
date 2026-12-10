import * as fs from 'fs'
import * as path from 'path'
import { app, safeStorage } from 'electron'
import { normalizeSettings } from '../shared/settings'
import type { AppSettings } from '../shared/types'

const TOKEN_PREFIX = 'enc:'

function settingsFile(): string {
  return path.join(app.getPath('userData'), 'settings.json')
}

function decryptToken(value: string): string {
  if (!value.startsWith(TOKEN_PREFIX)) return value
  try {
    return safeStorage.decryptString(Buffer.from(value.slice(TOKEN_PREFIX.length), 'base64'))
  } catch {
    return ''
  }
}

function encryptToken(value: string): string {
  if (!value) return ''
  if (!safeStorage.isEncryptionAvailable()) return value
  try {
    return TOKEN_PREFIX + safeStorage.encryptString(value).toString('base64')
  } catch {
    return value
  }
}

export function loadSettings(): AppSettings {
  const file = settingsFile()
  try {
    if (!fs.existsSync(file)) return normalizeSettings(null)
    const raw = fs.readFileSync(file, 'utf-8')
    if (!raw.trim()) return normalizeSettings(null)
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (typeof parsed.cloudToken === 'string') {
      parsed.cloudToken = decryptToken(parsed.cloudToken)
    }
    return normalizeSettings(parsed)
  } catch (error) {
    console.error('Failed to load settings:', error)
    return normalizeSettings(null)
  }
}

export function saveSettings(settings: AppSettings): void {
  const file = settingsFile()
  const tmp = `${file}.tmp`
  const normalized = normalizeSettings(settings)
  const persisted = { ...normalized, cloudToken: encryptToken(normalized.cloudToken) }
  const data = JSON.stringify(persisted, null, 2)
  fs.writeFileSync(tmp, data, 'utf-8')
  fs.renameSync(tmp, file)
}