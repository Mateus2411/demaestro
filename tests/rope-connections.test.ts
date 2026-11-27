import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const code = readFileSync(
  resolve(__dirname, '../src/renderer/src/canvas/Connections.tsx'),
  'utf8'
)

describe('conexões com cordas', () => {
  it('atualiza as pontas sem recriar a corda', () => {
    expect(code).toContain('setRopeEndpoints(entry.rope, af, at)')
    expect(code).not.toContain('entry.rope = createRope(af, at)')
  })
})
