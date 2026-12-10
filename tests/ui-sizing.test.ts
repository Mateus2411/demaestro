import { describe, it, expect } from 'vitest'
import { readCss, tokenBlock } from './theme-tokens.helper'

const css = readCss()

interface Rule {
  selectors: string[]
  body: string
}

const rules: Rule[] = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({
  selectors: match[1].split(',').map((selector) => selector.trim()),
  body: match[2]
}))

function dimension(body: string, property: string): number {
  if (new RegExp(`(?:^|[;\\s])${property}:\\s*var\\(--hit-min\\)`).test(body)) return 24
  const match = body.match(new RegExp(`(?:^|[;\\s])${property}:\\s*(\\d+(?:\\.\\d+)?)px`))
  return match ? Number(match[1]) : 0
}

function hitSize(selector: string): number {
  return Math.max(0, ...rules
    .filter((rule) => rule.selectors.includes(selector))
    .map((rule) => Math.max(...['width', 'height', 'min-width', 'min-height'].map((property) => dimension(rule.body, property)))))
}

describe('tamanho da interface', () => {
  it('não usa tipografia abaixo de 11px', () => {
    const small: string[] = []
    for (const match of css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) {
      if (Number(match[1]) < 11) {
        const line = css.slice(0, match.index).split('\n').length
        small.push(`L${line}: ${match[0]}`)
      }
    }
    expect(small, small.join('\n')).toEqual([])
    expect(tokenBlock(css, ':root')).toContain('--fs-micro: 11px')
  })

  it('dá alvo mínimo de 24px aos controles pequenos', () => {
    const controls = ['.node-close', '.portal-button', '.sidebar-panel', '.layers-close', '.layers-action', '.vault-tree-twisty']
    for (const selector of controls) {
      expect(hitSize(selector), `${selector} sem alvo de 24px`).toBeGreaterThanOrEqual(24)
    }
    expect(tokenBlock(css, ':root')).toContain('--hit-min: 24px')
  })
})
