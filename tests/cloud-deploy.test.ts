import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

function src(file: string): string {
  return readFileSync(resolve(__dirname, '..', file), 'utf8')
}

describe('cloud deploy', () => {
  it('arquivos existem e contêm variáveis esperadas', () => {
    expect(existsSync(resolve(__dirname, '..', 'server', 'index.mjs'))).toBe(true)
    expect(existsSync(resolve(__dirname, '..', 'server', 'Dockerfile'))).toBe(true)
    expect(existsSync(resolve(__dirname, '..', 'server', 'docker-compose.yml'))).toBe(true)
    expect(existsSync(resolve(__dirname, '..', 'server', '.env.example'))).toBe(true)
    expect(existsSync(resolve(__dirname, '..', 'server', 'README.md'))).toBe(true)

    const env = src('server/.env.example')
    expect(env).toContain('DEMAESTRO_PORT')
    expect(env).toContain('DEMAESTRO_DATA_DIR')
    expect(env).toContain('DEMAESTRO_ORIGIN')

    const idx = src('server/index.mjs')
    expect(idx).toContain('DEMAESTRO_PORT')
    expect(idx).toContain('DEMAESTRO_DATA_DIR')
    expect(idx).toContain('DEMAESTRO_ORIGIN')
  })
})