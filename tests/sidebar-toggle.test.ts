import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { WorkspaceSidebar } from '../src/renderer/src/canvas/WorkspaceSidebar'
import { filterCommands } from '../src/renderer/src/canvas/commands'
import { CommandPalette } from '../src/renderer/src/canvas/CommandPalette'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src/renderer/src', file), 'utf8')
}

describe('sidebar que esconde', () => {
  it('oferece botão para esconder a sidebar aberta', () => {
    const html = renderToStaticMarkup(createElement(WorkspaceSidebar, {
      open: true,
      onToggle: () => {}
    }))
    expect(html).toContain('class="workspace-sidebar"')
    expect(html).toContain('<button type="button" class="sidebar-panel"')
    expect(html).toContain('aria-label="Ocultar sidebar"')
  })

  it('oferece botão para mostrar a sidebar escondida', () => {
    const html = renderToStaticMarkup(createElement(WorkspaceSidebar, {
      open: false,
      onToggle: () => {}
    }))
    expect(html).not.toContain('class="workspace-sidebar"')
    expect(html).toContain('aria-label="Mostrar sidebar"')
    expect(html).toContain('class="sidebar-reveal"')
  })

  it('remove o deslocamento da sidebar dos elementos flutuantes', () => {
    const css = readFileSync(resolve(__dirname, '../src/renderer/src/styles.css'), 'utf8')
    expect(css).toContain('.app.sidebar-hidden .context-toolbar')
    expect(css).toContain('.app.sidebar-hidden .empty-state')
  })

  it('mantém o botão de mostrar sem depender de um handler externo', () => {
    const sidebar = source('canvas/WorkspaceSidebar.tsx')
    expect(sidebar).toContain('onToggle = () => {}')
  })

  it('liga o botão, o comando e o estado da aplicação', () => {
    const app = source('App.tsx')
    expect(app).toContain('demaestro:toggle-sidebar')
    expect(app).toContain('setSidebarOpen((open) => !open)')
    expect(app).toContain('sidebar-hidden')
    expect(app).toContain('open={sidebarOpen}')
    expect(app).toContain('onToggle={toggleSidebar}')
    expect(filterCommands('SIDEBAR').map((command) => command.id)).toEqual(['sidebar'])
    const palette = renderToStaticMarkup(createElement(CommandPalette, { open: true, onClose: () => {} }))
    expect(palette).toContain('Sidebar')
    const css = readFileSync(resolve(__dirname, '../src/renderer/src/styles.css'), 'utf8')
    expect(css).toContain('.sidebar-reveal')
    expect(css).toContain('.app.sidebar-hidden .toolbar')
  })
})
