import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'

const css = readFileSync('src/renderer/src/styles.css', 'utf8')

function block(selector: string): string {
  const start = css.indexOf(selector)
  if (start < 0) return ''
  return css.slice(start, css.indexOf('}', start))
}

describe('dark theme contrast', () => {
  it('uses theme tokens for tooltips so they stay legible in dark mode', () => {
    expect(block(':root {')).toMatch(/--tooltip-bg:/)
    expect(block(':root[data-theme="dark"] {')).toMatch(/--tooltip-bg:/)
    expect(css).toMatch(/\[data-tip\]::after[\s\S]*?background: var\(--tooltip-bg\)/)
    expect(css).toMatch(/\[data-tip\]::after[\s\S]*?color: var\(--tooltip-text\)/)
  })

  it('uses dark text on the light accent button in dark mode', () => {
    expect(css).toMatch(/:root\[data-theme="dark"\] \.btn-primary[\s\S]*?color: #0a1420/)
  })
})
