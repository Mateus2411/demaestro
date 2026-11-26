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
  it('renders the eight icons in the same order as the reference', () => {
    const html = toolbarMarkup()
    const labels = [...html.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map((m) => m[1])
    expect(labels).toEqual([
      'Selecionar',
      'Criar terminal',
      'Criar nota',
      'Conectar nós',
      'Criar terminal em diretório',
      'Criar portal',
      'Renomear selecionado',
      'Editar selecionado'
    ])
  })

  it('uses paperclip, folder, text and pencil icons', () => {
    for (const name of ['paperclip', 'folder', 'text', 'pencil']) {
      expect(source).toContain(`name="${name}"`)
    }
  })

  it('keeps connect active state and dispatches rename/edit intents', () => {
    expect(source).toContain('demaestro:rename-node')
    expect(source).toContain('demaestro:edit-node')
    expect(source).toContain('connectFrom ?')
  })

  it('keeps all eight icons at full contrast', () => {
    expect(toolbarMarkup()).not.toContain('disabled=""')
  })

  it('no longer duplicates context actions in the main bar', () => {
    const html = toolbarMarkup()
    expect(html).not.toContain('aria-label="Duplicar selecionado"')
    expect(html).not.toContain('aria-label="Excluir selecionado"')
    expect(html).not.toContain('aria-label="Restaurar zoom"')
  })
})
