import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgv } from '../cli/omaestri.mjs'
import { CliBridge } from '../src/main/cliBridge'
import { MessageBus } from '../src/main/messageBus'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('comandos e painel de atualização', () => {
  it('parseia update check, download, install e status', () => {
    expect(parseArgv(['update'])).toEqual({ command: 'update', args: {} })
    expect(parseArgv(['update', 'check'])).toEqual({ command: 'update', args: { action: 'check' } })
    expect(parseArgv(['update', 'install'])).toEqual({ command: 'update', args: { action: 'install' } })
  })

  it('bridge devolve estado e rejeita ação inválida', async () => {
    const state = { status: 'available', currentVersion: '0.1.1', availableVersion: '0.1.2', notes: '', progress: 0, message: '' }
    const updater = {
      check: vi.fn(async () => state),
      download: vi.fn(async () => ({ ...state, status: 'ready' })),
      install: vi.fn(),
      getState: vi.fn(() => state)
    }
    const bridge = new CliBridge({ list: () => [] } as any, async () => ({}), '0.1.1', new MessageBus(), undefined, undefined, undefined, updater as any)
    expect((await bridge.handle({ command: 'update', args: { action: 'check' } } as any)).data).toEqual(state)
    expect((await bridge.handle({ command: 'update', args: { action: 'status' } } as any)).data).toEqual(state)
    expect((await bridge.handle({ command: 'update', args: { action: 'voar' } } as any)).ok).toBe(false)
    expect(updater.check).toHaveBeenCalledTimes(1)
  })

  it('bridge transforma falha do updater em resposta de erro', async () => {
    const updater = {
      check: vi.fn(async () => { throw new Error('servidor fora do ar') }),
      download: vi.fn(async () => { throw new Error('download falhou') }),
      install: vi.fn(() => { throw new Error('instalador ausente') }),
      getState: vi.fn()
    }
    const bridge = new CliBridge({ list: () => [] } as any, async () => ({}), '0.1.1', new MessageBus(), undefined, undefined, undefined, updater as any)
    for (const action of ['check', 'download', 'install']) {
      const response = await bridge.handle({ command: 'update', args: { action } } as any)
      expect(response.ok).toBe(false)
      expect(response.error).toMatch(/servidor fora do ar|download falhou|instalador ausente/)
    }
  })

  it('main registra canais e cria o updater', () => {
    const main = read('src/main/index.ts')
    for (const channel of ['update:check', 'update:download', 'update:install', 'update:state', 'update:status']) {
      expect(main).toContain(channel)
    }
    expect(main).toContain('new Updater(')
    expect(main).toContain('applyPending()')
    expect(main).toContain('startAutoCheck()')
  })

  it('preload e api expõem as funções de atualização', () => {
    const preload = read('src/preload/index.ts')
    const api = read('src/renderer/src/api.ts')
    for (const name of ['updateCheck', 'updateDownload', 'updateInstall', 'updateState', 'onUpdateStatus']) {
      expect(preload).toContain(name)
      expect(api).toContain(name)
    }
  })

  it('painel de configurações tem a seção Atualizações', () => {
    const dialog = read('src/renderer/src/canvas/SettingsDialog.tsx')
    expect(dialog).toContain('Atualizações')
    expect(dialog).toContain('id="update-url"')
    expect(dialog).toContain('Usa o release do GitHub')
    expect(dialog).toContain('id="update-auto"')
    expect(dialog).toContain('id="update-check"')
    expect(dialog).toContain('id="update-download"')
    expect(dialog).toContain('id="update-install"')
    expect(dialog).toContain('id="update-status"')
    expect(read('src/renderer/src/styles.css')).toContain('.update-section')
  })

  it('skill ensina o agente a verificar atualizações', () => {
    const skill = read('skills/demaestro/SKILL.md')
    expect(skill).toContain('omaestri update check')
    expect(skill).toContain('publish:release')
  })
})
