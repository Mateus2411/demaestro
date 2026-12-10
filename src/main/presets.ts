import type { PresetId } from '../shared/types'
import { PRESETS } from '../shared/types'

const isWindows = process.platform === 'win32'

export function resolvePreset(preset: PresetId): { file: string; args: string[] } {
  const p = PRESETS[preset]
  if (!p) throw new Error('unknown preset: ' + preset)
  if (isWindows) {
    if (p.command === null) {
      return { file: 'powershell.exe', args: ['-NoLogo', '-NoExit'] }
    }
    return { file: 'powershell.exe', args: ['-NoLogo', '-NoExit', '-Command', p.command] }
  }
  const shell = process.env.SHELL || '/bin/bash'
  if (p.command === null) {
    return { file: shell, args: [] }
  }
  return { file: shell, args: ['-c', p.command] }
}
