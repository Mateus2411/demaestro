import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import { normalizeSettings } from '../shared/settings'
import type { AppSettings } from '../shared/types'

function settingsFile(): string {
  return path.join(app.getPath('userData'), 'settings.json')
}

export function loadSettings(): AppSettings {
  const file = settingsFile()
  try {
    if (!fs.existsSync(file)) return normalizeSettings(null)
    const raw = fs.readFileSync(file, 'utf-8')
    if (!raw.trim()) return normalizeSettings(null)
    return normalizeSettings(JSON.parse(raw))
  } catch (error) {
    console.error('Failed to load settings:', error)
    return normalizeSettings(null)
  }
}

export function saveSettings(settings: AppSettings): void {
  const file = settingsFile()
  const tmp = `${file}.tmp`
  const data = JSON.stringify(normalizeSettings(settings), null, 2)
  fs.writeFileSync(tmp, data, 'utf-8')
  fs.renameSync(tmp, file)
}
