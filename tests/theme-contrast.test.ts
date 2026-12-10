import { describe, it, expect } from 'vitest'
import { TOKEN_BLOCK_SELECTORS, readCss, tokenBlock } from './theme-tokens.helper'
import { contrastRatio, resolveToken } from './theme-contrast.helper'

const css = readCss()

const PAIRS: Array<{ label: string; foreground: string; background: string; minimum: number }> = [
  { label: 'texto', foreground: '--text', background: '--bg-canvas', minimum: 4.5 },
  { label: 'texto secundário', foreground: '--text-secondary', background: '--bg-canvas', minimum: 4.5 },
  { label: 'texto terciário', foreground: '--text-tertiary', background: '--bg-canvas', minimum: 4.5 },
  { label: 'texto terciário sobre superfície', foreground: '--text-tertiary', background: '--surface-solid', minimum: 4.5 },
  { label: 'terminal', foreground: '--terminal-fg', background: '--terminal-bg', minimum: 4.5 },
  { label: 'label sobre accent', foreground: '--on-accent', background: '--accent', minimum: 4.5 },
  { label: 'erro', foreground: '--error-text', background: '--error-bg', minimum: 4.5 },
  { label: 'borda', foreground: '--border', background: '--bg-canvas', minimum: 1.5 }
]

describe('contraste WCAG AA nos temas', () => {
  for (const selector of TOKEN_BLOCK_SELECTORS) {
    it(`passa os mínimos em ${selector}`, () => {
      const block = tokenBlock(css, selector)
      const failures: string[] = []
      for (const pair of PAIRS) {
        const foreground = resolveToken(block, pair.foreground)
        const background = resolveToken(block, pair.background)
        const ratio = contrastRatio(foreground, background)
        if (ratio < pair.minimum) {
          failures.push(
            `${selector} ${pair.label}: ${foreground} sobre ${background} = ${ratio.toFixed(2)}:1 (mínimo ${pair.minimum}:1)`
          )
        }
      }
      expect(failures, failures.join('\n')).toEqual([])
    })
  }
})
