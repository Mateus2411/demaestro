import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('UI de nuvem no desktop', () => {
  it('_settingsDialog tem seção Nuvem', () => {
    const source = read('src/renderer/src/canvas/SettingsDialog.tsx')
    expect(source).toContain('<h3 className="settings-section-title">Nuvem</h3>')
    expect(source).toContain('settings-cloud-url')
    expect(source).toContain('settings-cloud-email')
    expect(source).toContain('settings-cloud-token')
    expect(source).toContain('Token da nuvem')
    expect(source).toContain('Conectar')
    expect(source).toContain('Desconectar')
    expect(source).toContain('Conectado')
  })

  it('comandos de nuvem existem na paleta sem nova ferramenta na toolbar', () => {
    const commands = read('src/renderer/src/canvas/commands.ts')
    expect(commands).toContain('Nuvem: conectar')
    expect(commands).toContain('Nuvem: sincronizar agora')
    const toolbar = read('src/renderer/src/canvas/Toolbar.tsx')
    expect(toolbar.match(/id="tool-/g) ?? []).toHaveLength(0)
  })
})
