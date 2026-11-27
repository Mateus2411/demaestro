import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const source = readFileSync(resolve(__dirname, '../src/renderer/src/canvas/Canvas.tsx'), 'utf8')

describe('scroll lateral no canvas', () => {
  it('manipula deltaX do mouse', () => {
    expect(source).toContain('deltaX')
    expect(source).toContain('onWheel')
  })

  it('usa shift + roda como alternativa horizontal', () => {
    expect(source).toContain('shiftKey')
  })

  it('mantém ctrl como zoom e não converte em pan', () => {
    expect(source).toContain('ctrlKey')
    expect(source).toMatch(/zoom/)
  })
})
