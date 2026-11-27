import { describe, it, expect } from 'vitest'
import { buildVaultTree, noteDestinationPath } from '../src/shared/obsidian'

describe('vault folder tree', () => {
  it('agrupa pastas e notas e recusa caminhos inseguros', () => {
    const tree = buildVaultTree([
      'Projetos/Alpha.md',
      'Projetos/Sub/Beta.md',
      'Raiz.md',
      '../ruim.md'
    ])
    expect(tree.path).toBe('')
    expect(tree.name).toBe('vault')
    expect(tree.folders.map((f) => f.name)).toEqual(['Projetos'])
    expect(tree.folders[0].folders[0].path).toBe('Projetos/Sub')
    expect(tree.folders[0].notes.map((n) => n.title)).toEqual(['Alpha'])
    expect(tree.folders[0].folders[0].notes.map((n) => n.title)).toEqual(['Beta'])
    expect(tree.notes.map((n) => n.path)).toEqual(['Raiz.md'])
    expect(JSON.stringify(tree)).not.toContain('../ruim.md')
  })

  it('inclui pastas vazias sem duplicar pastas vindas das notas', () => {
    const tree = buildVaultTree(['Projetos/Alpha.md'], ['Projetos', 'Vazio/Sub'])
    expect(tree.folders.map((f) => f.name)).toEqual(['Projetos', 'Vazio'])
    expect(tree.folders[0].notes.map((n) => n.title)).toEqual(['Alpha'])
    expect(tree.folders[1].folders[0].path).toBe('Vazio/Sub')
  })

  it('ordena pastas e notas por nome', () => {
    const tree = buildVaultTree(['B/z.md', 'A/b.md', 'A/a.md'])
    expect(tree.folders.map((f) => f.name)).toEqual(['A', 'B'])
    expect(tree.folders[0].notes.map((n) => n.title)).toEqual(['a', 'b'])
  })
})

describe('destino da nota', () => {
  it('preserva o arquivo original quando o título não muda', () => {
    expect(noteDestinationPath('2026 11 26', 'Arquivos', 'Arquivos/2026_11_26.md'))
      .toBe('Arquivos/2026_11_26.md')
    expect(noteDestinationPath('Alpha', 'Projetos', 'Projetos/Alpha.md'))
      .toBe('Projetos/Alpha.md')
  })

  it('usa o título quando a nota é nova ou muda de destino', () => {
    expect(noteDestinationPath('Novo titulo', '', '')).toBe('Novo-titulo.md')
    expect(noteDestinationPath('Alpha', 'Outra', '')).toBe('Outra/Alpha.md')
    expect(noteDestinationPath('Novo titulo', 'Arquivos', 'Arquivos/2026_11_26.md'))
      .toBe('Arquivos/Novo-titulo.md')
  })
})
