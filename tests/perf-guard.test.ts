import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('otimizações de CPU e empacotamento', () => {
  it('connections só anima quando há conexões e a aba está visível', () => {
    const source = read('src/renderer/src/canvas/Connections.tsx')
    expect(source).toContain('visibilitychange')
    expect(source).toContain('document.hidden')
    expect(source).toContain('requestAnimationFrame')
    expect(source).toMatch(/conns\.length/)
  })

  it('empacotamento poda locales e artefatos de debug do node-pty', () => {
    const yml = read('electron-builder.yml')
    expect(yml).toContain('compression: maximum')
    expect(yml).toContain('electronLanguages:')
    expect(yml).toContain('pt-BR')
    expect(yml).toContain('*.node')
    expect(yml).not.toMatch(/\*\*\/node-pty\/\*\*\s*$/m)
  })

  it('desliga smartUnpack para não arrastar .iobj/.ipdb/.tlog do node-pty', () => {
    const yml = read('electron-builder.yml')
    expect(yml).toMatch(/smartUnpack:\s*false/)
  })
})
