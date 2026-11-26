import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Toolbar } from '../src/renderer/src/canvas/Toolbar'

const source = readFileSync(resolve(__dirname, '../src/renderer/src/canvas/Toolbar.tsx'), 'utf8')

function toolbarMarkup(): string {
  return renderToStaticMarkup(createElement(Toolbar))
}

describe('toolbar visual parity', () => {
  it('renders eight compact tool buttons', () => {
    const buttons = toolbarMarkup().match(/<button[^>]*>/g) ?? []
    expect(buttons).toHaveLength(8)
  })

  it('exposes duplicate, delete and reset-view actions', () => {
    const html = toolbarMarkup()
    expect(html).toContain('aria-label="Duplicar selecionado"')
    expect(html).toContain('aria-label="Excluir selecionado"')
    expect(html).toContain('aria-label="Restaurar zoom"')
  })

  it('wires the new actions to the existing store capabilities', () => {
    expect(source).toContain('duplicateNode(current, store.workspace.nodes)')
    expect(source).toContain('store.removeNode(selectedId)')
    expect(source).toContain("setViewport({ x: 0, y: 0, zoom: 1 })")
  })
})
