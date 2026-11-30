import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(__dirname, '../src/renderer/src/styles.css'), 'utf8').replace(/\r\n/g, '\n')

describe('visual system', () => {
  it('defines the Maestri light canvas tokens', () => {
    for (const token of [
      '--bg-canvas: #fff',
      '--grid: #f1f1f1',
      '--sidebar-bg: #eaf4fb',
      '--surface: rgba(255, 255, 255, .78)',
      '--text: #1d1d1f',
      '--accent: #0a84ff',
      '--shadow-node: 0 3px 10px rgba(0, 0, 0, .15)',
      '--font:'
    ]) {
      expect(css, `missing ${token}`).toContain(token)
    }
  })

  it('resolves every custom property used in the stylesheet', () => {
    const defined = new Set([...css.matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((match) => match[1]))
    const inline = new Set(['--grid-x', '--grid-y', '--grid-size', '--grid-opacity', '--preset-color'])
    const missing = [...new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]))]
      .filter((token) => !defined.has(token) && !inline.has(token))
    expect(missing).toEqual([])
  })

  it('centers floating pills without the entrance animation overriding the offset', () => {
    for (const selector of ['.toolbar', '.context-toolbar']) {
      const rule = css.match(new RegExp(`${selector} \\{[\\s\\S]*?\\}`))?.[0] ?? ''
      expect(rule).toContain('translate: -50% 0;')
      expect(rule).not.toContain('transform: translateX(-50%)')
    }
  })

  it('uses a neutral workspace badge', () => {
    const badge = css.match(/\.workspace-badge \{[\s\S]*?\}/)?.[0] ?? ''
    expect(badge).toContain('background: rgba(0, 0, 0, .08)')
    expect(badge).toContain('color: var(--text-secondary)')
  })

  it('styles the workspace sidebar and the inline controls dock', () => {
    expect(css).toContain('.workspace-sidebar {')
    expect(css).toContain('.sidebar-traffic-lights')
    expect(css).toContain('.sidebar-search')
    expect(css).toContain('.workspace-badge')
    expect(css).toContain('.dock-icon')
    expect(css).toContain('flex-direction: row')
  })

  it('keeps the old dark canvas palette out of the light default', () => {
    expect(css).not.toContain('#0b0e13')
    expect(css).not.toContain('#121720')
    expect(css).toMatch(/:root \{\s*color-scheme: light;/)
    expect(css).not.toMatch(/:root \{\s*color-scheme: dark/)
    expect(css).toContain(':root[data-theme="dark"] {\n  color-scheme: dark;')
  })

  it('uses a fine 16px grid and dashed blue selection', () => {
    expect(css).toContain('background-size: 16px 16px')
    expect(css).toContain('outline: 2px dashed var(--accent)')
    expect(css).toContain('outline-offset: 3px')
  })

  it('provides labelled icons for every toolbar action', async () => {
    const { ICON_META } = await import('../src/renderer/src/canvas/Icons')
    for (const name of ['cursor', 'terminal', 'note', 'portal', 'link', 'close', 'map', 'minus', 'plus', 'copy', 'trash', 'folder', 'globe', 'search', 'panel', 'target', 'layers', 'paperclip', 'text', 'pencil', 'chevron-down', 'settings']) {
      expect(ICON_META[name as keyof typeof ICON_META]?.label, `missing icon ${name}`).toBeTruthy()
    }
  })
})
