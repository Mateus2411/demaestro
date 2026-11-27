import { describe, it, expect } from 'vitest'
import { buildVaultTree } from '../src/shared/obsidian'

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

  it('ordena pastas e notas por nome', () => {
    const tree = buildVaultTree(['B/z.md', 'A/b.md', 'A/a.md'])
    expect(tree.folders.map((f) => f.name)).toEqual(['A', 'B'])
    expect(tree.folders[0].notes.map((n) => n.title)).toEqual(['a', 'b'])
  })
})
