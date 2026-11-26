import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { WorkspaceSidebar, sidebarBadge } from '../src/renderer/src/canvas/WorkspaceSidebar'

const source = readFileSync(resolve(__dirname, '../src/renderer/src/canvas/WorkspaceSidebar.tsx'), 'utf8')

describe('workspace sidebar', () => {
  it('renders the window dots, search field and workspace card', () => {
    const html = renderToStaticMarkup(createElement(WorkspaceSidebar))
    expect(html).toContain('sidebar-traffic-lights')
    expect(html).toContain('placeholder="Search Workspaces"')
    expect(html).toContain('My Workspace')
    expect(html).toContain('~/')
  })

  it('exposes a labelled create-terminal button', () => {
    const html = renderToStaticMarkup(createElement(WorkspaceSidebar))
    expect(html).toContain('aria-label="Criar terminal"')
    expect(html).toContain('sidebar-plus-chevron')
    expect(source).toContain('name="chevron-down"')
    expect(html).toContain('aria-label="Configurações"')
    expect(source).toContain('name="settings"')
  })

  it('formats the workspace node count as a badge', () => {
    expect(sidebarBadge(0)).toBe('0')
    expect(sidebarBadge(12)).toBe('12')
  })

  it('wires the plus button to the node factory', () => {
    expect(source).toContain("createCanvasNode('terminal'")
  })
})
