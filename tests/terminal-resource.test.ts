import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('recursos do terminal', () => {
  it('usa IntersectionObserver para descarregar WebGL fora da viewport', () => {
    const source = read('src/renderer/src/canvas/TerminalNode.tsx')
    expect(source).toContain('IntersectionObserver')
    expect(source).toMatch(/dispose\(\)/)
  })

  it('main usa sandbox e matada de PTY ao fechar', () => {
    const main = read('src/main/index.ts')
    expect(main).toContain('sandbox: true')
    expect(main).toContain('pty?.killAll()')
  })
})
