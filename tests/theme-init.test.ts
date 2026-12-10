import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import vm from 'node:vm'

const source = readFileSync(resolve(__dirname, '../src/renderer/public/theme-init.js'), 'utf8')

function run(cache: string | null, prefersDark = false) {
  const dataset: Record<string, string> = {}
  const style: Record<string, string> = {}
  const store = new Map<string, string>()
  if (cache !== null) store.set('demaestro.theme', cache)
  const sandbox = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null },
    matchMedia: () => ({ matches: prefersDark }),
    document: { documentElement: { dataset, style: { setProperty: (k: string, v: string) => { style[k] = v } } } }
  }
  vm.runInNewContext(source, sandbox)
  return { dataset, style }
}

describe('theme-init', () => {
  it('aplica preset, tema e accent do cache', () => {
    const out = run(JSON.stringify({ preset: 'nord', theme: 'dark', accent: '#88c0d0' }))
    expect(out.dataset.theme).toBe('dark')
    expect(out.dataset.preset).toBe('nord')
    expect(out.style['--accent']).toBe('#88c0d0')
  })

  it('respeita followSystem no boot', () => {
    const out = run(JSON.stringify({ preset: 'light', theme: 'light', accent: '#0a84ff', followSystem: true }), true)
    expect(out.dataset.theme).toBe('dark')
  })

  it('ignora cache ausente ou corrompido', () => {
    expect(() => run(null)).not.toThrow()
    expect(run('{not json')).toEqual({ dataset: {}, style: {} })
    expect(run(JSON.stringify({ preset: 'neon', theme: 'x', accent: 'red' })).dataset).toEqual({})
  })

  it('aplica as cores do tema personalizado no boot', () => {
    const custom = {
      base: 'dark', bgCanvas: '#101010', surface: '#181818', text: '#f5f5f5',
      textSecondary: '#c0c0c0', border: '#303030'
    }
    const out = run(JSON.stringify({ preset: 'custom', theme: 'dark', accent: '#ff9f0a', custom }))
    expect(out.dataset.preset).toBe('custom')
    expect(out.style['--bg-canvas']).toBe('#101010')
    expect(out.style['--surface']).toBe('#181818')
    expect(out.style['--text']).toBe('#f5f5f5')
    expect(out.style['--text-secondary']).toBe('#c0c0c0')
    expect(out.style['--border']).toBe('#303030')
  })

  it('descarta custom inválido sem aplicar nada', () => {
    const out = run(JSON.stringify({
      preset: 'custom', theme: 'dark', accent: '#ff9f0a',
      custom: { base: 'neon', bgCanvas: '#101010' }
    }))
    expect(out).toEqual({ dataset: {}, style: {} })
  })
})
