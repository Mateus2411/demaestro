import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'

const css = readFileSync('src/renderer/src/styles.css', 'utf8')

describe('dark theme', () => {
  it('defines dark tokens and a system preference fallback', () => {
    expect(css).toContain(':root[data-theme="dark"]')
    expect(css).toContain('@media (prefers-color-scheme: dark)')
    expect(css).toContain('data-theme="system"')
  })

  it('overrides fixed light surfaces in dark mode', () => {
    expect(css).toMatch(/data-theme="dark"[\s\S]*\.workspace-card/)
    expect(css).toMatch(/data-theme="dark"[\s\S]*\.toolbar/)
  })
})
