import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const css = readFileSync(resolve(__dirname, '../src/renderer/src/styles.css'), 'utf8').replace(/\r\n/g, '\n')

describe('visual system', () => {
  it('defines the Maestri light canvas tokens', () => {
    for (const token of [
      '--bg-canvas: #f8f9fb',
      '--grid: #e6e9ef',
      '--sidebar-bg: #eef1f6',
      '--surface: rgba(255, 255, 255, .86)',
      '--text: #1d1d1f',
      '--accent: #0a84ff',
      '--shadow-node: 0 1px 2px rgba(15, 23, 42, .05), 0 10px 26px rgba(15, 23, 42, .10)',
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
    expect(badge).toContain('background: var(--hover-fill)')
    expect(badge).toContain('color: var(--text-secondary)')
  })

  it('styles the workspace sidebar and the inline controls dock', () => {
    expect(css).toContain('.workspace-sidebar {')
    expect(css).toContain('.sidebar-brand')
    expect(css).toContain('.workspace-card {')
    expect(css).toContain('.workspace-badge')
    expect(css).toContain('.dock-icon')
    expect(css).toContain('.zoom-dock')
    expect(css).toContain('flex-direction: row')
  })

  it('keeps the old dark canvas palette out of the light default', () => {
    expect(css).not.toContain('#0b0e13')
    expect(css).not.toContain('#121720')
    expect(css).toMatch(/:root \{\s*color-scheme: light;/)
    expect(css).not.toMatch(/:root \{\s*color-scheme: dark/)
    expect(css).toContain(':root[data-theme="dark"] {\n  color-scheme: dark;')
  })

  it('uses a fine 16px grid and an accent selection ring', () => {
    expect(css).toContain('background-size: 16px 16px')
    const selected = css.match(/\.node\.selected \{[\s\S]*?\}/)?.[0] ?? ''
    expect(selected).toContain('box-shadow: 0 0 0 3px var(--accent-soft)')
    expect(selected).toContain('color-mix(in srgb, var(--accent) 55%, var(--border))')
    expect(css).not.toContain('outline: 2px dashed var(--accent)')
  })

  it('provides labelled icons for every toolbar action', async () => {
    const { ICON_META } = await import('../src/renderer/src/canvas/Icons')
    for (const name of ['cursor', 'terminal', 'note', 'portal', 'link', 'close', 'map', 'minus', 'plus', 'copy', 'trash', 'folder', 'globe', 'search', 'panel', 'target', 'layers', 'paperclip', 'text', 'pencil', 'chevron-down', 'settings']) {
      expect(ICON_META[name as keyof typeof ICON_META]?.label, `missing icon ${name}`).toBeTruthy()
    }
  })
})
