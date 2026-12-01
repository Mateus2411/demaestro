import { describe, expect, it } from 'vitest'
import {
  DEFAULT_UPDATE_URL,
  assertSafeUpdateUrl,
  githubReleaseAssetUrl,
  isGitHubReleaseUrl,
  isNewerVersion,
  manifestUrl,
  normalizeManifest,
  parseVersion,
  resolveArtifactUrl,
  updateMessage
} from '../src/shared/updates'
import type { UpdateState } from '../src/shared/updates'

describe('atualização', () => {
  it('compara versões numericamente, ignorando prefixo e sufixo', () => {
    expect(parseVersion('v0.1.10-beta.1')).toEqual([0, 1, 10])
    expect(isNewerVersion('0.1.10', '0.1.9')).toBe(true)
    expect(isNewerVersion('v0.1.1', '0.1.1')).toBe(false)
    expect(isNewerVersion('0.1.0', '0.1.0')).toBe(false)
    expect(isNewerVersion('inválida', '0.1.0')).toBe(false)
    expect(parseVersion('9'.repeat(400))).toEqual([])
    expect(isNewerVersion('9'.repeat(400), '0.1.0')).toBe(false)
  })

  it('aceita apenas https ou http local na URL de atualização', () => {
    expect(assertSafeUpdateUrl(' https://nuvem.test/updates/ ')).toBe('https://nuvem.test/updates')
    expect(assertSafeUpdateUrl('http://127.0.0.1:3000')).toBe('http://127.0.0.1:3000')
    expect(() => assertSafeUpdateUrl('file:///C:/temp')).toThrow('URL de atualização inválida')
    expect(() => assertSafeUpdateUrl('http://evil.test')).toThrow('URL de atualização inválida')
    expect(() => assertSafeUpdateUrl('https://user:pass@nuvem.test')).toThrow('URL de atualização inválida')
  })

  it('usa a API do último release do GitHub como origem padrão de atualização', () => {
    expect(assertSafeUpdateUrl(DEFAULT_UPDATE_URL)).toBe(DEFAULT_UPDATE_URL)
    expect(DEFAULT_UPDATE_URL).toBe('https://api.github.com/repos/Mateus2411/demaestro/releases/latest')
    expect(manifestUrl(DEFAULT_UPDATE_URL)).toBe(DEFAULT_UPDATE_URL)
    expect(isGitHubReleaseUrl(DEFAULT_UPDATE_URL)).toBe(true)
    expect(isGitHubReleaseUrl('https://nuvem.test/updates')).toBe(false)
    expect(githubReleaseAssetUrl({
      assets: [
        { name: 'instalador.exe', browser_download_url: 'https://github.com/o/r/releases/download/v1/a.exe' },
        { name: 'latest.json', browser_download_url: 'https://github.com/o/r/releases/download/v1/latest.json' }
      ]
    })).toBe('https://github.com/o/r/releases/download/v1/latest.json')
    expect(githubReleaseAssetUrl({ assets: [] })).toBe('')
    expect(manifestUrl('https://nuvem.test/updates')).toBe('https://nuvem.test/updates/api/releases/latest')
    expect(resolveArtifactUrl('https://github.com/Mateus2411/demaestro/releases/latest/download/latest.json',
      '/Mateus2411/demaestro/releases/download/v0.1.0/setup.exe'))
      .toBe('https://github.com/Mateus2411/demaestro/releases/download/v0.1.0/setup.exe')
  })

  it('resolve o artefato na mesma origem do manifesto', () => {
    expect(resolveArtifactUrl('https://nuvem.test/updates', '/api/releases/download/setup.exe'))
      .toBe('https://nuvem.test/api/releases/download/setup.exe')
    expect(() => resolveArtifactUrl('https://nuvem.test/updates', 'https://evil.test/setup.exe'))
      .toThrow('origem')
  })

  it('normaliza manifesto válido e rejeita hash inválido', () => {
    const raw = {
      version: 'v0.1.2',
      notes: 'Correções',
      publishedAt: '2026-11-27T00:00:00.000Z',
      artifact: {
        url: '/api/releases/download/setup.exe',
        sha256: 'a'.repeat(64),
        size: 1234
      }
    }
    expect(normalizeManifest(raw)).toEqual({ ...raw, version: '0.1.2' })
    expect(normalizeManifest({ ...raw, artifact: { ...raw.artifact, sha256: 'abc' } })).toBeNull()
    expect(normalizeManifest({ ...raw, version: '' })).toBeNull()
  })

  it('formata mensagens de estado em português', () => {
    const base: UpdateState = {
      status: 'available', currentVersion: '0.1.0', availableVersion: '0.1.1',
      notes: '', progress: 0, message: ''
    }
    expect(updateMessage(base)).toContain('0.1.1')
    expect(updateMessage({ ...base, status: 'ready' })).toContain('pronta')
    expect(updateMessage({ ...base, status: 'up-to-date' })).toContain('atualizado')
    expect(updateMessage({ ...base, status: 'error', message: 'falha' })).toContain('falha')
  })
})
