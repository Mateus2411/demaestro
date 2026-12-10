import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { TOKEN_BLOCK_SELECTORS, readCss, tokenBlock } from './theme-tokens.helper'

const PAINTED = /(?:^|[;{])\s*(color|background|background-color|border|border-top|border-right|border-bottom|border-left|fill|stroke|outline)\s*:\s*([^;{}]+)/gi
const LITERAL = /(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\()/i

function withoutTokenBlocks(css: string): string {
  let stripped = css
  for (const selector of TOKEN_BLOCK_SELECTORS) {
    const block = tokenBlock(css, selector)
    if (stripped.includes(block)) stripped = stripped.replace(block, block.replace(/[^\n]/g, ''))
  }
  return stripped
}

const css = readCss()

describe('uso de tokens', () => {
  it('não pinta nada com cor literal fora dos blocos de token', () => {
    const stripped = withoutTokenBlocks(css)
    const violations: string[] = []
    for (const match of stripped.matchAll(PAINTED)) {
      if (!LITERAL.test(match[2])) continue
      const line = stripped.slice(0, match.index).split('\n').length
      violations.push(`L${line}: ${match[1]}: ${match[2].trim()}`)
    }
    expect(violations, violations.join('\n')).toEqual([])
  })

  it('deixa o minimapa usar classes em vez de cores inline', () => {
    const minimap = readFileSync(resolve(__dirname, '../src/renderer/src/canvas/Minimap.tsx'), 'utf8')
    expect(minimap).not.toMatch(/fill="rgba/)
    expect(minimap).not.toMatch(/stroke="#/)
  })
})
