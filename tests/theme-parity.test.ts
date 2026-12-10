import { describe, it, expect } from 'vitest'
import {
  DATA_PRESET_BLOCKS,
  THEME_TOKENS,
  TOKEN_BLOCK_SELECTORS,
  readCss,
  tokenBlock,
  tokenNames
} from './theme-tokens.helper'

const css = readCss()

describe('paridade dos blocos de tema', () => {
  for (const selector of TOKEN_BLOCK_SELECTORS) {
    it(`define todos os ${THEME_TOKENS.length} tokens em ${selector}`, () => {
      const defined = tokenNames(tokenBlock(css, selector))
      const missing = THEME_TOKENS.filter((token) => !defined.includes(token))
      expect(missing, `faltando em ${selector}: ${missing.join(', ')}`).toEqual([])
    })
  }

  it('tem os três presets extras e nenhum modo system no CSS', () => {
    for (const preset of DATA_PRESET_BLOCKS) {
      expect(css).toContain(`:root[data-preset="${preset}"] {`)
    }
    expect(css).not.toContain('data-theme="system"')
  })
})
