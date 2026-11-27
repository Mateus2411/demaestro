import { describe, it, expect } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStore } from '../server/store.mjs'

describe('cloud store', () => {
  it('leitura inexistente retorna fallback', () => {
    const dir = mkdtempSync(join(tmpdir(), 'store-'))
    const store = createStore(dir)
    expect(store.readJSON('missing.json', { a: 1 })).toEqual({ a: 1 })
  })

  it('escrita atômica substitui conteúdo', () => {
    const dir = mkdtempSync(join(tmpdir(), 'store-'))
    const store = createStore(dir)
    store.writeJSON('foo.json', { x: 2 })
    expect(store.readJSON('foo.json', null)).toEqual({ x: 2 })
  })

  it('diretório por conta é isolado', () => {
    const dir = mkdtempSync(join(tmpdir(), 'store-'))
    const store = createStore(dir)
    const d1 = store.accountDir('hash-a')
    const d2 = store.accountDir('hash-b')
    expect(d1).not.toBe(d2)
    expect(d1).toContain('hash-a')
    expect(d2).toContain('hash-b')
  })
})