import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')

function src(file: string): string {
  return readFileSync(resolve(root, 'mobile/src', file), 'utf8')
}

describe('mobile ui', () => {
  it('declara as telas principais', () => {
    const app = src('App.tsx')
    for (const token of ['Login', 'Workspaces', 'Canvas', 'Terminal']) {
      expect(app).toContain(token)
    }
  })

  it('mostra cartao Abrir no PC para portais', () => {
    const app = src('App.tsx')
    expect(app).toContain('Abrir no PC')
  })

  it('mostra PC offline quando sem eventos', () => {
    const app = src('App.tsx')
    expect(app).toContain('PC offline')
  })

  it('usa estilos responsivos', () => {
    const css = src('styles.css')
    expect(css).toContain('@media (max-width: 430px)')
    expect(css).toContain('--accent: #0a84ff')
  })
})
