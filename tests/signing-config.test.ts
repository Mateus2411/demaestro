import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const yml = readFileSync(resolve(root, 'electron-builder.yml'), 'utf8')

describe('configuração de assinatura', () => {
  it('usa variáveis de ambiente para certificado', () => {
    expect(yml).toContain('CSC_LINK')
    expect(yml).toContain('CSC_KEY_PASSWORD')
  })

  it('não declara opções de assinatura inválidas no schema', () => {
    expect(yml).not.toContain('certificateFile:')
    expect(yml).not.toContain('signingHashAlgorithms:')
  })
})
