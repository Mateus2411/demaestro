import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildVaultTree } from '../src/shared/obsidian'
import { VaultTree } from '../src/renderer/src/canvas/VaultTree'

describe('árvore compartilhada da vault', () => {
  it('renderiza pastas, notas e o botão de contrair', () => {
    const html = renderToStaticMarkup(createElement(VaultTree, {
      node: buildVaultTree(['Pasta/Nota.md']),
      onNote: () => {}
    }))
    expect(html).toContain('Pasta')
    expect(html).toContain('Nota')
    expect(html).toContain('aria-label="Contrair Pasta"')
  })

  it('mostra pastas sem botão quando não há ação de pasta', () => {
    const html = renderToStaticMarkup(createElement(VaultTree, {
      node: buildVaultTree([], ['Vazia']),
      onNote: () => {}
    }))
    expect(html).toContain('Vazia')
    expect(html).not.toContain('vault-tree-folder')
  })
})
