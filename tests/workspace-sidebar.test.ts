import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { WorkspaceSidebar, sidebarBadge } from '../src/renderer/src/canvas/WorkspaceSidebar'
import { SidebarCreateMenu } from '../src/renderer/src/canvas/SidebarCreateMenu'
import { PRESETS, PRESET_IDS } from '../src/shared/types'

const source = readFileSync(resolve(__dirname, '../src/renderer/src/canvas/WorkspaceSidebar.tsx'), 'utf8')

describe('workspace sidebar', () => {
  it('renders the brand mark and workspace card', () => {
    const html = renderToStaticMarkup(createElement(WorkspaceSidebar))
    expect(html).toContain('sidebar-brand')
    expect(html).toContain('sidebar-brand-name')
    expect(html).toContain('My Workspace')
    expect(html).toContain('Canvas local')
    expect(html).toContain('workspace-badge')
  })

  it('exposes a labelled create-terminal button and a real dropdown trigger', () => {
    const html = renderToStaticMarkup(createElement(WorkspaceSidebar))
    expect(html).toContain('aria-label="Criar terminal"')
    expect(html).toContain('aria-haspopup="menu"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('sidebar-plus-toggle')
    expect(source).toContain('name="chevron-down"')
    expect(html).toContain('aria-label="Configurações"')
    expect(source).toContain('name="settings"')
  })

  it('lists every agent preset in the create menu', () => {
    const html = renderToStaticMarkup(createElement(SidebarCreateMenu, {
      defaultPreset: 'claude',
      onSelect: () => {},
      onCustomize: () => {}
    }))
    expect(html).toContain('role="menu"')
    for (const id of PRESET_IDS) {
      expect(html).toContain(PRESETS[id].label)
      expect(html).toContain(PRESETS[id].command ?? 'shell padrão')
    }
    expect(html).toContain('Personalizado')
    expect(html).toContain('sidebar-create-badge')
  })

  it('formats the workspace node count as a badge', () => {
    expect(sidebarBadge(0)).toBe('0')
    expect(sidebarBadge(12)).toBe('12')
  })

  it('wires the plus button to the node factory', () => {
    expect(source).toContain("createCanvasNode('terminal'")
  })
})
