import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'

const css = readFileSync('src/renderer/src/styles.css', 'utf8')

describe('dark theme', () => {
  it('define os blocos de paleta escura e os presets extras', () => {
    expect(css).toContain(':root[data-theme="dark"]')
    for (const preset of ['nord', 'solarized', 'contrast']) {
      expect(css).toContain(`:root[data-preset="${preset}"]`)
    }
    expect(css).not.toContain('data-theme="system"')
  })

  it('sobrescreve superfícies fixas no escuro', () => {
    expect(css).toMatch(/data-theme="dark"[\s\S]*\.workspace-card/)
    expect(css).toMatch(/data-theme="dark"[\s\S]*\.toolbar/)
  })
})
