import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const THEME_TOKENS = [
  '--bg-canvas', '--grid', '--sidebar-bg', '--surface', '--surface-solid', '--surface-muted',
  '--scrim', '--dialog-shadow', '--sidebar-gradient-start', '--sidebar-gradient-end', '--border', '--border-strong',
  '--text', '--text-secondary', '--text-tertiary', '--accent', '--accent-soft', '--green', '--amber', '--red',
  '--note-bg', '--note-header', '--note-text', '--note-border', '--terminal-bg', '--terminal-fg', '--terminal-fg-muted',
  '--terminal-border', '--tooltip-bg', '--tooltip-text', '--shadow-node', '--shadow-float',
  '--divider', '--rope-stroke', '--minimap-bg', '--minimap-viewport', '--minimap-node',
  '--error-bg', '--error-text', '--error-border', '--portal-icon', '--traffic-red', '--traffic-yellow', '--traffic-green',
  '--on-accent', '--hover-fill', '--hover-fill-strong', '--code-bg', '--overlay-strong', '--warn-icon',
  '--fs-micro', '--fs-sm', '--fs-base', '--fs-lg', '--fs-title', '--hit-min'
] as const

export const DATA_PRESET_BLOCKS = ['nord', 'solarized', 'contrast'] as const

export const TOKEN_BLOCK_SELECTORS = [
  ':root',
  ':root[data-theme="dark"]',
  ...DATA_PRESET_BLOCKS.map((preset) => `:root[data-preset="${preset}"]`)
]

export function readCss(): string {
  return readFileSync(resolve(__dirname, '../src/renderer/src/styles.css'), 'utf8').replace(/\r\n/g, '\n')
}

export function tokenBlock(css: string, selector: string): string {
  const start = css.indexOf(selector + ' {')
  if (start === -1) throw new Error(`bloco \`${selector}\` não encontrado no CSS`)
  let depth = 0
  for (let index = css.indexOf('{', start); index < css.length; index += 1) {
    if (css[index] === '{') depth += 1
    else if (css[index] === '}') {
      depth -= 1
      if (depth === 0) return css.slice(start, index + 1)
    }
  }
  throw new Error(`bloco \`${selector}\` sem fechamento`)
}

export function tokenNames(block: string): string[] {
  const names = new Set<string>()
  for (const match of block.matchAll(/(--[a-z0-9-]+)\s*:/g)) names.add(match[1])
  return [...names]
}
