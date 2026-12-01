import { describe, it, expect, afterEach } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../server/app.mjs'
import { buildManifest, publishRelease } from '../scripts/publish-release.mjs'
import { githubArtifactUrl } from '../scripts/publish-github-release.mjs'

describe('servidor de atualizações', () => {
  let app: any = null
  let base = ''

  afterEach(async () => {
    if (app) await app.close()
    app = null
  })

  async function start(root: string) {
    app = createApp({ dataDir: root, origin: '*' })
    await new Promise<void>((resolve) => app.server.listen(0, resolve))
    const addr = app.server.address()
    base = `http://127.0.0.1:${addr.port}`
  }

  it('publica o manifesto e o instalador sem autenticação', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'releases-'))
    const releases = join(dir, 'releases')
    mkdirSync(releases, { recursive: true })
    writeFileSync(join(releases, 'latest.json'), JSON.stringify({ version: '0.1.2' }))
    writeFileSync(join(releases, 'setup.exe'), 'conteudo do instalador')
    await start(dir)

    const latest = await fetch(`${base}/api/releases/latest`)
    expect(latest.status).toBe(200)
    expect((await latest.json()).version).toBe('0.1.2')

    const file = await fetch(`${base}/api/releases/download/setup.exe`)
    expect(file.status).toBe(200)
    expect(await file.text()).toBe('conteudo do instalador')
  })

  it('responde 404 quando não há versão publicada', async () => {
    await start(mkdtempSync(join(tmpdir(), 'releases-empty-')))
    const res = await fetch(`${base}/api/releases/latest`)
    expect(res.status).toBe(404)
    expect((await res.json()).ok).toBe(false)
  })

  it('rejeita travessia de diretório no download', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'releases-safe-'))
    const releases = join(dir, 'releases')
    mkdirSync(releases, { recursive: true })
    writeFileSync(join(dir, 'segredo.txt'), 'não vazar')
    await start(dir)

    const res = await fetch(`${base}/api/releases/download/..%2fsegredo.txt`)
    expect(res.status).toBe(400)
    expect(await res.text()).not.toContain('não vazar')
  })

  it('rejeita nome com byte nulo sem derrubar o servidor', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'releases-null-'))
    mkdirSync(join(dir, 'releases'), { recursive: true })
    await start(dir)

    const res = await fetch(`${base}/api/releases/download/a%00b.exe`)
    expect(res.status).toBe(400)
    const health = await fetch(`${base}/api/releases/latest`)
    expect(health.status).toBe(404)
  })

  it('gera manifesto com hash e tamanho do exe', () => {
    const dir = mkdtempSync(join(tmpdir(), 'publish-'))
    const exe = join(dir, 'Demaestro Setup 0.1.2.exe')
    writeFileSync(exe, 'conteudo do instalador')
    const manifest = buildManifest({
      exePath: exe,
      version: '0.1.2',
      notes: 'Correções',
      publishedAt: '2026-11-27T00:00:00.000Z'
    })
    expect(manifest.version).toBe('0.1.2')
    expect(manifest.artifact.sha256).toBe(createHash('sha256').update('conteudo do instalador').digest('hex'))
    expect(manifest.artifact.size).toBe(22)
    expect(manifest.artifact.url).toBe('/api/releases/download/Demaestro%20Setup%200.1.2.exe')
  })

  it('gera manifesto com URL absoluta para release do GitHub', () => {
    const dir = mkdtempSync(join(tmpdir(), 'publish-github-'))
    const exe = join(dir, 'Demaestro.Setup.0.1.2.exe')
    writeFileSync(exe, 'conteudo do instalador')
    const manifest = buildManifest({
      exePath: exe,
      version: '0.1.2',
      artifactUrl: '/Mateus2411/demaestro/releases/download/v0.1.2/Demaestro.Setup.0.1.2.exe'
    })
    expect(manifest.artifact.url).toBe('/Mateus2411/demaestro/releases/download/v0.1.2/Demaestro.Setup.0.1.2.exe')
    expect(manifest.artifact.size).toBe(22)
  })

  it('monta a URL do instalador hospedado no GitHub release', () => {
    expect(githubArtifactUrl({ repo: 'Mateus2411/demaestro', version: 'v0.1.2', exePath: 'Demaestro.Setup.0.1.2.exe' }))
      .toBe('/Mateus2411/demaestro/releases/download/v0.1.2/Demaestro.Setup.0.1.2.exe')
    expect(githubArtifactUrl({ repo: 'Mateus2411/demaestro', version: '0.1.2', exePath: 'Demaestro Setup 0.1.2.exe' }))
      .toBe('/Mateus2411/demaestro/releases/download/v0.1.2/Demaestro.Setup.0.1.2.exe')
  })

  it('copia o exe e grava latest.json no diretório de releases', () => {
    const root = mkdtempSync(join(tmpdir(), 'publish-out-'))
    const exe = join(root, 'Demaestro Setup 0.1.2.exe')
    writeFileSync(exe, 'conteudo do instalador')
    const out = join(root, 'releases')
    const manifest = publishRelease({
      exePath: exe,
      version: '0.1.2',
      notes: 'Correções',
      outDir: out,
      publishedAt: '2026-11-27T00:00:00.000Z'
    })
    expect(JSON.parse(readFileSync(join(out, 'latest.json'), 'utf8'))).toEqual(manifest)
    expect(readFileSync(join(out, 'Demaestro Setup 0.1.2.exe'), 'utf8')).toBe('conteudo do instalador')
  })
})
