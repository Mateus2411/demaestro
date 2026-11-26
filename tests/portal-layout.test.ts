import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'

const css = readFileSync('src/renderer/src/styles.css', 'utf8')

describe('portal layout', () => {
  it('pins the webview to the node body', () => {
    expect(css).toMatch(/\.portal-node \.node-body[\s\S]*?flex-direction: column/)
    expect(css).toMatch(/\.portal-webview[\s\S]*?position: absolute/)
    expect(css).toMatch(/\.portal-webview[\s\S]*?top: 34px/)
    expect(css).toMatch(/\.portal-webview[\s\S]*?bottom: 0/)
  })
  it('does not rely on a percentage height calculated from the bar', () => {
    expect(css).not.toMatch(/\.portal-webview[^}]*height: calc\(100% - 34px\)/)
  })
})
