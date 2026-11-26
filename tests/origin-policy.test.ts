import { describe, it, expect } from 'vitest'
import { normalizeOrigin, originAllowed } from '../src/shared/origins'

describe('origin policy', () => {
  it('normalizes web and opaque origins', () => {
    expect(normalizeOrigin('https://exemplo.com/caminho?x=1')).toBe('https://exemplo.com')
    expect(normalizeOrigin('file:///C:/temp/index.html')).toBe('null')
    expect(normalizeOrigin('null')).toBe('null')
    expect(normalizeOrigin('')).toBe('')
    expect(normalizeOrigin('nao é url')).toBe('')
  })

  it('fails closed for empty or malformed origins', () => {
    expect(originAllowed('', ['*'])).toBe(false)
    expect(originAllowed('   ', ['*'])).toBe(false)
    expect(originAllowed('nao é url', ['*'])).toBe(false)
    expect(originAllowed('https://externo.test', ['https://exemplo.com'])).toBe(false)
  })

  it('accepts wildcard and exact origins', () => {
    expect(originAllowed('https://externo.test', ['*'])).toBe(true)
    expect(originAllowed('file:///C:/temp/index.html', ['*'])).toBe(true)
    expect(originAllowed('https://exemplo.com/pagina', ['https://exemplo.com'])).toBe(true)
    expect(originAllowed('file:///C:/temp/index.html', ['null'])).toBe(true)
  })
})
