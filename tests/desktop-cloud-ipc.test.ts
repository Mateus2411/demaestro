import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('integração de nuvem no Electron', () => {
  it('registra os canais cloud no main', () => {
    const main = read('src/main/index.ts')
    for (const channel of ['cloud:status', 'cloud:connect', 'cloud:disconnect', 'cloud:sync', 'cloud:pty-input']) {
      expect(main, `canal ${channel}`).toContain(channel)
    }
    expect(main).toContain("from './cloud'")
    expect(main).toContain('CloudClient')
  })

  it('publica saída de PTY e aplica entrada remota', () => {
    const main = read('src/main/index.ts')
    expect(main).toContain("pty.on('data'")
    expect(main).toContain("'output'")
    expect(main).toContain('cloud.publishPty')
    expect(main).toContain('onRemotePty')
    expect(main).toContain('pty.write')
  })

  it('espelha o save de workspace na nuvem sem bloquear o disco', () => {
    const main = read('src/main/index.ts')
    expect(main).toContain("cloud.push('workspace'")
  })

  it('expõe os canais no preload', () => {
    const preload = read('src/preload/index.ts')
    for (const method of ['cloudConnect', 'cloudDisconnect', 'cloudSync', 'onCloudStatus']) {
      expect(preload, method).toContain(method)
    }
  })

  it('expõe os métodos na API do renderer', () => {
    const api = read('src/renderer/src/api.ts')
    for (const method of ['cloudConnect', 'cloudDisconnect', 'cloudSync', 'onCloudStatus']) {
      expect(api, method).toContain(method)
    }
  })
})
