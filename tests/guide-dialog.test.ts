import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Guia de primeiros passos dentro do app', () => {
  it('tem um diálogo com os temas principais e linguagem para iniciantes', () => {
    const dialog = read('src/renderer/src/canvas/GuideDialog.tsx')
    expect(dialog).toContain('Guia de primeiros passos')
    expect(dialog).toContain('Vincular é ligar o que você já tem ao canvas')
    expect(dialog).toContain('Notas do Obsidian')
    expect(dialog).toContain('Conectar a nuvem')
    expect(dialog).toContain('Agentes e terminais')
    expect(dialog).toContain('Atualizações')
    expect(dialog).toContain('Nunca mostre o token')
    expect(dialog).toContain('Ctrl + K')
  })

  it('pode ser aberto pela paleta, pela sidebar, pela tela vazia e pelas configurações', () => {
    expect(read('src/renderer/src/canvas/commands.ts')).toContain("event: 'demaestro:open-guide'")
    expect(read('src/renderer/src/App.tsx')).toContain("'demaestro:open-guide'")
    expect(read('src/renderer/src/canvas/WorkspaceSidebar.tsx')).toContain("'demaestro:open-guide'")
    expect(read('src/renderer/src/canvas/EmptyState.tsx')).toContain("'demaestro:open-guide'")
    expect(read('src/renderer/src/canvas/SettingsDialog.tsx')).toContain('id="settings-open-guide"')
  })

  it('não adiciona botão na toolbar principal', () => {
    const toolbar = read('src/renderer/src/canvas/Toolbar.tsx')
    expect(toolbar.match(/id="tool-/g) ?? []).toHaveLength(0)
  })

  it('tem estilos responsivos e compatíveis com o tema', () => {
    const css = read('src/renderer/src/styles.css')
    expect(css).toContain('.guide-dialog')
    expect(css).toContain('.guide-steps')
    expect(css).toContain('.guide-callout.warn')
    expect(css).toContain('@media (max-width: 760px)')
  })
})
