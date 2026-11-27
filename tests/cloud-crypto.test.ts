import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword, randomToken, hashToken } from '../server/crypto.mjs'

describe('cloud crypto', () => {
  it('gera hash determinístico com salt informado', () => {
    const a = hashPassword('senha123', 'salt-fixo')
    const b = hashPassword('senha123', 'salt-fixo')
    expect(a.salt).toBe('salt-fixo')
    expect(a.hash).toBe(b.hash)
    expect(verifyPassword('senha123', a.salt, a.hash)).toBe(true)
  })

  it('senha errada falha', () => {
    const { salt, hash } = hashPassword('senha123')
    expect(verifyPassword('errada', salt, hash)).toBe(false)
  })

  it('token tem 64 hex', () => {
    const t = randomToken()
    expect(t).toMatch(/^[0-9a-f]{64}$/)
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/)
  })
})