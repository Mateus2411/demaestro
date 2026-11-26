import { describe, it, expect } from 'vitest'
import { NODE_NAME_SUGGESTIONS, normalizeNodeTitle, resolveNodeTarget } from '../src/shared/nodeNames'

describe('normalizeNodeTitle', () => {
  it('trims, collapses whitespace and keeps common role names', () => {
    expect(normalizeNodeTitle('  Orquestrador   geral  ')).toBe('Orquestrador geral')
    expect(normalizeNodeTitle('Searcher')).toBe('Searcher')
    expect(normalizeNodeTitle('')).toBe('')
    expect(normalizeNodeTitle(null)).toBe('')
  })

  it('drops control characters and caps at 80 characters', () => {
    expect(normalizeNodeTitle(' Orques\ttrador\r\n')).toBe('Orques trador')
    expect(normalizeNodeTitle('x'.repeat(120)).length).toBe(80)
  })
})

describe('role suggestions', () => {
  it('offers the names the user asked for', () => {
    expect(NODE_NAME_SUGGESTIONS).toContain('Orquestrador')
    expect(NODE_NAME_SUGGESTIONS).toContain('Searcher')
  })
})

describe('resolveNodeTarget', () => {
  const nodes = [
    { id: '475db1dc', title: 'Orquestrador' },
    { id: '8459ff59', title: 'Searcher' }
  ]

  it('resolves by id, exact title, case-insensitive title and prefix', () => {
    expect(resolveNodeTarget(nodes, '475d').node?.title).toBe('Orquestrador')
    expect(resolveNodeTarget(nodes, 'Searcher').node?.id).toBe('8459ff59')
    expect(resolveNodeTarget(nodes, 'searcher').node?.id).toBe('8459ff59')
    expect(resolveNodeTarget(nodes, 'orq').node?.id).toBe('475db1dc')
  })

  it('reports ambiguity and missing nodes in Portuguese', () => {
    expect(resolveNodeTarget([...nodes, { id: '333', title: 'Orquestrador' }], 'Orquestrador').error)
      .toMatch(/ambíguo/)
    expect(resolveNodeTarget(nodes, 'nope').error).toMatch(/nó não encontrado/)
  })
})
