import type { PresetId } from '../shared/types'
import { PRESETS } from '../shared/types'

export function resolvePreset(preset: PresetId): { file: string; args: string[] } {
  const p = PRESETS[preset]
  if (!p) throw new Error('unknown preset: ' + preset)
  if (p.command === null) {
    return { file: 'powershell.exe', args: ['-NoLogo', '-NoExit'] }
  }
  return { file: 'powershell.exe', args: ['-NoLogo', '-NoExit', '-Command', p.command] }
}