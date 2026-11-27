import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')

describe('mobile scaffold', () => {
  it('manifest tem display standalone e nome Demaestro', () => {
    const manifest = JSON.parse(readFileSync(resolve(root, 'mobile/public/manifest.webmanifest'), 'utf8'))
    expect(manifest.name).toBe('Demaestro')
    expect(manifest.display).toBe('standalone')
  })

  it('registra o service worker', () => {
    const main = readFileSync(resolve(root, 'mobile/src/main.tsx'), 'utf8')
    expect(main).toContain("serviceWorker.register('/sw.js')")
  })

  it('possui icone svg', () => {
    const icon = readFileSync(resolve(root, 'mobile/public/icon.svg'), 'utf8')
    expect(icon).toContain('<svg')
  })

  it('expoe script build:mobile no package.json raiz', () => {
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))
    expect(pkg.scripts['build:mobile']).toBe('vite build --config mobile/vite.config.ts')
  })
})
