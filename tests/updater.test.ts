import { describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Updater } from '../src/main/updater'

const BASE = 'http://127.0.0.1:4123'
const HASH = createHash('sha256').update('conteudo do instalador').digest('hex')
const manifest = {
  version: '0.1.2',
  notes: 'Correções e melhorias',
  publishedAt: '2026-11-27T00:00:00.000Z',
  artifact: { url: '/api/releases/download/Demaestro Setup 0.1.2.exe', sha256: HASH, size: 22 }
}

function dir() {
  return mkdtempSync(join(tmpdir(), 'updater-'))
}

function jsonFetch(body: unknown, status = 200): typeof fetch {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch
}

function bytesFetch(bytes: string, status = 200): typeof fetch {
  return vi.fn(async (input: string | URL | Request) => {
    const url = String(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
    if (url.endsWith('/api/releases/latest')) {
      return new Response(JSON.stringify(manifest), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return new Response(bytes, { status })
  }) as unknown as typeof fetch
}

function make(root: string, fetchFn: typeof fetch, overrides: Record<string, unknown> = {}) {
  const options = {
    currentVersion: '0.1.1',
    getUpdateUrl: () => BASE,
    userDataDir: root,
    fetchFn,
    platform: 'win32',
    onState: vi.fn(),
    onRequestQuit: vi.fn(),
    onInstalled: vi.fn(),
    ...overrides
  }
  return { updater: new Updater(options), options }
}

describe('updater', () => {
  it('avisa quando há versão nova e guarda as notas', async () => {
    const { updater } = make(dir(), jsonFetch(manifest))
    const state = await updater.check()
    expect(state.status).toBe('available')
    expect(state.availableVersion).toBe('0.1.2')
    expect(state.notes).toBe('Correções e melhorias')
  })

  it('não avisa quando a versão é igual', async () => {
    const { updater } = make(dir(), jsonFetch({ ...manifest, version: '0.1.1' }))
    expect((await updater.check()).status).toBe('up-to-date')
  })

  it('busca o manifesto diretamente quando a URL já aponta para latest.json', async () => {
    const urls: string[] = []
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      urls.push(String(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url))
      return new Response(JSON.stringify({ ...manifest, version: '0.1.0' }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      })
    }) as unknown as typeof fetch
    const { updater } = make(dir(), fetchFn, {
      getUpdateUrl: () => 'https://github.com/Mateus2411/demaestro/releases/latest/download/latest.json'
    })
    expect((await updater.check()).status).toBe('up-to-date')
    expect(urls).toEqual(['https://github.com/Mateus2411/demaestro/releases/latest/download/latest.json'])
  })

  it('encontra latest.json no último release da API do GitHub e resolve o instalador por lá', async () => {
    const urls: string[] = []
    const githubManifest = {
      ...manifest,
      artifact: { ...manifest.artifact, url: '/Mateus2411/demaestro/releases/download/v0.1.2/Demaestro.Setup.0.1.2.exe' }
    }
    const fetchFn = vi.fn(async (input: string | URL | Request) => {
      const url = String(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
      urls.push(url)
      if (url.includes('api.github.com')) {
        return new Response(JSON.stringify({
          tag_name: 'v0.1.2',
          assets: [{ name: 'latest.json', browser_download_url: 'https://github.com/Mateus2411/demaestro/releases/download/v0.1.2/latest.json' }]
        }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.endsWith('latest.json')) {
        return new Response(JSON.stringify(githubManifest), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      return new Response('conteudo do instalador', { status: 200 })
    }) as unknown as typeof fetch
    const { updater } = make(dir(), fetchFn, {
      getUpdateUrl: () => 'https://api.github.com/repos/Mateus2411/demaestro/releases/latest'
    })
    expect((await updater.check()).status).toBe('available')
    await updater.download()
    expect(urls[0]).toBe('https://api.github.com/repos/Mateus2411/demaestro/releases/latest')
    expect(urls[1]).toBe('https://github.com/Mateus2411/demaestro/releases/download/v0.1.2/latest.json')
    expect(urls[2]).toBe('https://github.com/Mateus2411/demaestro/releases/download/v0.1.2/Demaestro.Setup.0.1.2.exe')
  })

  it('falha com URL vazia sem tentar rede', async () => {
    const fetchFn = jsonFetch(manifest)
    const { updater } = make(dir(), fetchFn, { getUpdateUrl: () => '' })
    await expect(updater.check()).rejects.toThrow('URL')
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('baixa e valida o instalador pelo SHA-256', async () => {
    const { updater } = make(dir(), bytesFetch('conteudo do instalador'))
    await updater.check()
    const state = await updater.download()
    expect(state.status).toBe('ready')
    expect(existsSync(state.downloadedPath!)).toBe(true)
    expect(state.downloadedPath).toContain('Demaestro_Setup_0.1.2.exe')
  })

  it('rejeita download com hash divergente e não deixa arquivo pronto', async () => {
    const root = dir()
    const { updater } = make(root, bytesFetch('conteudo diferente'))
    await updater.check()
    await expect(updater.download()).rejects.toThrow('SHA-256')
    expect(updater.getState().status).toBe('error')
    expect(updater.getState().downloadedPath).toBeUndefined()
  })

  it('mantém o instalador pronto quando a checagem automática roda de novo', async () => {
    const { updater } = make(dir(), bytesFetch('conteudo do instalador'))
    await updater.check()
    const ready = await updater.download()
    const again = await updater.check()
    expect(again.status).toBe('ready')
    expect(again.downloadedPath).toBe(ready.downloadedPath)
  })

  it('agenda instalação gravando pending.json e pedindo o fechamento', async () => {
    const root = dir()
    const { updater, options } = make(root, bytesFetch('conteudo do instalador'))
    await updater.check()
    await updater.download()
    updater.install()
    const pending = JSON.parse(readFileSync(join(root, 'updates', 'pending.json'), 'utf8'))
    expect(pending.version).toBe('0.1.2')
    expect(options.onRequestQuit).toHaveBeenCalled()
  })

  it('aplica pending na próxima abertura e remove o marcador', async () => {
    const root = dir()
    const updates = join(root, 'updates')
    mkdirSync(updates, { recursive: true })
    const installer = join(updates, 'setup.exe')
    writeFileSync(installer, 'conteudo do instalador')
    writeFileSync(join(updates, 'pending.json'), JSON.stringify({
      version: '0.1.2', path: installer, sha256: HASH
    }))
    let exit: (code: number) => void = () => {}
    const spawnFn = vi.fn(() => ({
      on(event: string, cb: (code: number) => void) { if (event === 'exit') exit = cb }
    }))
    const { updater, options } = make(root, jsonFetch(manifest), { spawnFn })
    const applied = await updater.applyPending()
    expect(applied).toBe(true)
    expect(spawnFn).toHaveBeenCalledWith(installer, ['/S', '--updated', '--force-run'])
    exit(0)
    expect(options.onInstalled).toHaveBeenCalled()
    expect(existsSync(join(updates, 'pending.json'))).toBe(false)
  })

  it('não aplica pending com hash divergente', async () => {
    const root = dir()
    const updates = join(root, 'updates')
    mkdirSync(updates, { recursive: true })
    const installer = join(updates, 'setup.exe')
    writeFileSync(installer, 'corrompido')
    writeFileSync(join(updates, 'pending.json'), JSON.stringify({
      version: '0.1.2', path: installer, sha256: HASH
    }))
    const spawnFn = vi.fn()
    const { updater } = make(root, jsonFetch(manifest), { spawnFn })
    await expect(updater.applyPending()).rejects.toThrow('SHA-256')
    expect(spawnFn).not.toHaveBeenCalled()
    expect(existsSync(join(updates, 'pending.json'))).toBe(false)
  })

  it('mantém o marcador quando o instalador não consegue ser iniciado', async () => {
    const root = dir()
    const updates = join(root, 'updates')
    mkdirSync(updates, { recursive: true })
    const installer = join(updates, 'setup.exe')
    writeFileSync(installer, 'conteudo do instalador')
    writeFileSync(join(updates, 'pending.json'), JSON.stringify({
      version: '0.1.2', path: installer, sha256: HASH
    }))
    const spawnFn = vi.fn(() => { throw new Error('sem permissão') })
    const { updater } = make(root, jsonFetch(manifest), { spawnFn })
    await expect(updater.applyPending()).rejects.toThrow('sem permissão')
    expect(existsSync(join(updates, 'pending.json'))).toBe(true)
  })

  it('limpa o caminho baixado quando a instalação falha', async () => {
    const { updater } = make(dir(), bytesFetch('conteudo do instalador'))
    await updater.check()
    const ready = await updater.download()
    writeFileSync(ready.downloadedPath!, 'adulterado')
    expect(() => updater.install()).toThrow('SHA-256')
    expect(updater.getState().status).toBe('error')
    expect(updater.getState().downloadedPath).toBeUndefined()
  })
})
