import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const doc = readFileSync(resolve(__dirname, '../docs/signing.md'), 'utf8')

describe('documentação de assinatura', () => {
  it('explica que certificado autoassinado não é confiável', () => {
    expect(doc.toLowerCase()).toContain('autoassinado')
    expect(doc.toLowerCase()).toContain('smartscreen')
  })

  it('explica OV/EV e submissão', () => {
    expect(doc).toContain('EV')
    expect(doc).toContain('Microsoft')
    expect(doc).toContain('SmartScreen')
  })
})
