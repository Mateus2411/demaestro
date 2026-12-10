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
})
