import { describe, expect, it } from 'vitest'
import { buildFlow } from '../src/main/flows'

describe('construtor de fluxos', () => {
  it('cria terminal a partir de descrição', () => {
    const flow = buildFlow('quero um terminal para rodar testes')
    expect(flow.actions[0]).toMatchObject({ type: 'create-terminal', preset: 'shell' })
  })

  it('cria nota quando a descrição pede anotação', () => {
    const flow = buildFlow('crie uma nota com o plano')
    expect(flow.actions.map((a) => a.type)).toContain('create-note')
  })

  it('cria portal quando a descrição menciona site', () => {
    const flow = buildFlow('abrir site de documentação https://example.com no portal')
    expect(flow.actions.map((a) => a.type)).toContain('open-portal')
    expect(flow.actions.find((a) => a.type === 'open-portal')?.url).toBe('https://example.com')
  })

  it('gera conexões entre os nóscriados', () => {
    const flow = buildFlow('terminal e nota conectados')
    expect(flow.actions.map((a) => a.type)).toContain('connect')
  })

  it('descrição vazia não gera ações', () => {
    expect(buildFlow('').actions).toEqual([])
  })

  it('descrição desconhecida gera pelo menos um terminal', () => {
    expect(buildFlow('xyz').actions.length).toBeGreaterThan(0)
  })
})
