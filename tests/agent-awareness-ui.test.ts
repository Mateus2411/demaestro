import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { handleAwarenessControl } from '../src/renderer/src/cliHandlers/awareness'
import type { Workspace } from '../src/shared/types'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

const workspace: Workspace = {
  schemaVersion: 2,
  id: 'ws-1',
  name: 'Painel',
  nodes: [
    { id: 'a1', type: 'terminal', title: 'Orquestrador', frame: { x: 0, y: 0, w: 640, h: 420 }, z: 1, preset: 'claude', cwd: null, status: 'idle' },
    { id: 'a2', type: 'terminal', title: 'Revisor', frame: { x: 700, y: 20, w: 640, h: 420 }, z: 2, preset: 'codex', cwd: null, status: 'idle' }
  ],
  connections: [],
  viewport: { x: 0, y: 0, zoom: 1 }
}

describe('painel de consciência do agente', () => {
  it('foco seleciona e centraliza o nó alvo', async () => {
    const select = vi.fn()
    const setViewport = vi.fn()
    const result = await handleAwarenessControl('focus', { target: 'Revisor' }, {
      store: { workspace, select, setViewport } as any,
      viewportSize: { w: 1200, h: 800 }
    })
    expect(result).toEqual({ id: 'a2', focused: true })
    expect(select).toHaveBeenCalledWith('a2')
    expect(setViewport).toHaveBeenCalledWith({ x: -420, y: 170, zoom: 1 })
  })

  it('foco em alvo inexistente devolve erro claro', async () => {
    await expect(handleAwarenessControl('focus', { target: 'nada' }, {
      store: { workspace, select: vi.fn(), setViewport: vi.fn() } as any
    })).rejects.toThrow('nó não encontrado')
  })

  it('diálogo mostra identidade, ambiente e controles', () => {
    const dialog = read('src/renderer/src/canvas/AgentAwarenessDialog.tsx')
    expect(dialog).toContain('Consciência do agente')
    expect(dialog).toContain('awareness-briefing')
    expect(dialog).toContain('Quem eu sou')
    expect(dialog).toContain('OMAESTRI_TOKEN')
    expect(read('src/renderer/src/styles.css')).toContain('.awareness-dialog')
  })

  it('paleta e App abrem o painel', () => {
    expect(read('src/renderer/src/canvas/commands.ts')).toContain('demaestro:open-awareness')
    expect(read('src/renderer/src/App.tsx')).toContain('AgentAwarenessDialog')
  })

  it('bridge expõe a versão do app e o renderer responde context', () => {
    expect(read('src/preload/index.ts')).toContain('appVersion')
    expect(read('src/main/index.ts')).toContain("ipcMain.handle('app:version'")
    expect(read('src/renderer/src/App.tsx')).toContain("action === 'context'")
  })

  it('skill ensina o agente a consultar a própria consciência', () => {
    const skill = read('skills/demaestro/SKILL.md')
    expect(skill).toContain('omaestri self')
    expect(skill).toContain('omaestri briefing')
    expect(skill).toContain('omaestri control')
  })
})
