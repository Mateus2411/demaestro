import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('integração de agentes e fluxos na UI', () => {
  it('settings mostra agentes detectados', () => {
    const source = read('src/renderer/src/canvas/SettingsDialog.tsx')
    expect(source).toContain('Agentes detectados')
    expect(source).toContain('api.agentsList()')
  })

  it('paleta tem comando de fluxo', () => {
    const commands = read('src/renderer/src/canvas/commands.ts')
    expect(commands).toContain('Fluxo: criar a partir de descrição')
    expect(commands).toContain('demaestro:create-flow')
  })

  it('CLI expõe o skill', () => {
    const cli = read('cli/omaestri.mjs')
    expect(cli).toContain("case 'flow'")
    expect(cli).toContain("case 'agents'")
  })
})
