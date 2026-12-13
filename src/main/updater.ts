import { createHash } from 'node:crypto'
import { chmodSync, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, join, resolve, sep } from 'node:path'
import { spawn } from 'node:child_process'
import {
  assertSafeUpdateUrl,
  githubReleaseAssetUrl,
  isGitHubReleaseUrl,
  isNewerVersion,
  manifestUrl,
  normalizeManifest,
  resolveArtifactUrl
} from '../shared/updates'
import type { ReleaseManifest, UpdateState } from '../shared/updates'

interface SpawnedProcess {
  on(event: string, callback: (...args: any[]) => void): unknown
}

export type SpawnLike = (command: string, args: string[]) => SpawnedProcess

export interface UpdaterOptions {
  currentVersion: string
  getUpdateUrl(): string
  userDataDir: string
  fetchFn?: typeof fetch
  spawnFn?: SpawnLike
  platform?: string
  onState?: (state: UpdateState) => void
  onRequestQuit?: () => void
  onInstalled?: () => void
}

interface PendingInstall {
  version: string
  path: string
  sha256: string
}

function hashFile(file: string): string {
  const hash = createHash('sha256')
  hash.update(readFileSync(file))
  return hash.digest('hex')
}

function safeName(url: string): string {
  let decoded = ''
  try {
    decoded = decodeURIComponent(new URL(url).pathname)
  } catch {
    decoded = 'demaestro-update.exe'
  }
  const name = basename(decoded).replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^_+|_+$/g, '')
  if (process.platform === 'win32') return name.toLowerCase().endsWith('.exe') ? name : 'demaestro-update.exe'
  // Linux/macOS: preserve known installer extensions; default to a generic name.
  if (/\.(appimage|deb|rpm|tar\.gz|zip|dmg|pkg)$/i.test(name)) return name
  return name || 'demaestro-update'
}

export class Updater {
  private state: UpdateState
  private manifest: ReleaseManifest | null = null
  private manifestSource = ''
  private timer: ReturnType<typeof setInterval> | undefined
  private checking = false
  private readonly fetchFn: typeof fetch
  private readonly spawnFn: SpawnLike

  constructor(private readonly options: UpdaterOptions) {
    this.state = {
      status: 'idle',
      currentVersion: options.currentVersion,
      availableVersion: '',
      notes: '',
      progress: 0,
      message: ''
    }
    this.fetchFn = options.fetchFn ?? fetch
    this.spawnFn = options.spawnFn ?? (spawn as SpawnLike)
  }

  private emit(patch: Partial<UpdateState>): UpdateState {
    this.state = { ...this.state, ...patch }
    this.options.onState?.(this.getState())
    return this.getState()
  }

  getState(): UpdateState {
    return { ...this.state }
  }

  private baseUrl(): string {
    return assertSafeUpdateUrl(this.options.getUpdateUrl())
  }

  private updatesDir(): string {
    return join(this.options.userDataDir, 'updates')
  }

  private pendingFile(): string {
    return join(this.updatesDir(), 'pending.json')
  }

  private fail(error: unknown): never {
    const message = error instanceof Error ? error.message : String(error)
    this.emit({ status: 'error', message, progress: 0, downloadedPath: undefined })
    throw error
  }

  async check(): Promise<UpdateState> {
    if (this.checking) return this.getState()
    this.checking = true
    const previous = this.getState()
    try {
      const base = this.baseUrl()
      this.emit({ status: 'checking', message: 'Verificando atualizações...', progress: 0 })
      const source = manifestUrl(base)
      const response = await this.fetchFn(source, {
        headers: { accept: 'application/json' }
      })
      if (!response.ok) throw new Error(`servidor de atualizações respondeu ${response.status}`)
      const raw = await response.json()
      let manifestSource = source
      let data = raw
      if (isGitHubReleaseUrl(source)) {
        manifestSource = githubReleaseAssetUrl(raw)
        if (!manifestSource) throw new Error('manifesto não encontrado no release')
        const asset = await this.fetchFn(manifestSource, { headers: { accept: 'application/json' } })
        if (!asset.ok) throw new Error(`manifesto do release respondeu ${asset.status}`)
        data = await asset.json()
      }
      const manifest = normalizeManifest(data)
      if (!manifest) throw new Error('manifesto de atualização inválido')
      this.manifest = null
      this.manifestSource = manifestSource
      if (isNewerVersion(manifest.version, this.options.currentVersion)) {
        this.manifest = manifest
        const ready =
          previous.status === 'ready' &&
          previous.availableVersion === manifest.version &&
          Boolean(previous.downloadedPath) &&
          existsSync(String(previous.downloadedPath))
        if (ready) {
          return this.emit({
            status: 'ready',
            availableVersion: manifest.version,
            notes: manifest.notes,
            progress: 100,
            message: 'Atualização pronta para instalar.'
          })
        }
        return this.emit({
          status: 'available',
          availableVersion: manifest.version,
          notes: manifest.notes,
          downloadedPath: undefined,
          message: `Atualização disponível: ${manifest.version}.`
        })
      }
      return this.emit({
        status: 'up-to-date',
        availableVersion: manifest.version,
        notes: '',
        downloadedPath: undefined,
        message: 'O Demaestro está atualizado.'
      })
    } catch (error) {
      return this.fail(error)
    } finally {
      this.checking = false
    }
  }

  async download(): Promise<UpdateState> {
    try {
      if (!this.manifest) {
        await this.check()
      }
      if (!this.manifest || this.state.status !== 'available') {
        throw new Error('nenhuma atualização disponível')
      }
      const manifest = this.manifest
      const url = resolveArtifactUrl(this.manifestSource || this.baseUrl(), manifest.artifact.url)
      const response = await this.fetchFn(url)
      if (!response.ok) throw new Error(`download respondeu ${response.status}`)
      const body = response.body
      if (!body) throw new Error('download sem conteúdo')

      const dir = join(this.updatesDir(), 'pending')
      mkdirSync(dir, { recursive: true })
      const file = join(dir, safeName(url))
      const tmp = `${file}.part`
      const hash = createHash('sha256')
      let received = 0
      const writer = createWriteStream(tmp)
      const reader = body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value) continue
        const chunk = Buffer.from(value)
        received += chunk.length
        hash.update(chunk)
        if (!writer.write(chunk)) {
          await new Promise<void>((ok) => writer.once('drain', ok))
        }
        const percent = manifest.artifact.size
          ? Math.min(99, Math.round((received / manifest.artifact.size) * 100))
          : 0
        this.emit({ status: 'downloading', progress: percent, message: `Baixando... ${percent}%` })
      }
      await new Promise<void>((ok, fail) => {
        writer.once('finish', ok)
        writer.once('error', fail)
        writer.end()
      })

      const sha256 = hash.digest('hex')
      if (sha256 !== manifest.artifact.sha256 || received !== manifest.artifact.size) {
        unlinkSync(tmp)
        throw new Error('SHA-256 ou tamanho do instalador não confere')
      }
      renameSync(tmp, file)
      return this.emit({
        status: 'ready',
        progress: 100,
        downloadedPath: file,
        message: 'Atualização pronta para instalar.'
      })
    } catch (error) {
      return this.fail(error)
    }
  }

  install(): void {
    try {
      const file = this.state.downloadedPath
      if (!file || !this.manifest || !existsSync(file)) throw new Error('instalador não encontrado')
      if (hashFile(file) !== this.manifest.artifact.sha256) {
        throw new Error('SHA-256 do instalador não confere')
      }
      mkdirSync(this.updatesDir(), { recursive: true })
      const pending: PendingInstall = {
        version: this.manifest.version,
        path: file,
        sha256: this.manifest.artifact.sha256
      }
      const tmp = `${this.pendingFile()}.tmp`
      writeFileSync(tmp, JSON.stringify(pending, null, 2), 'utf-8')
      renameSync(tmp, this.pendingFile())
      this.emit({
        status: 'ready',
        message: `Instalação da versão ${pending.version} agendada para a próxima abertura.`
      })
      this.options.onRequestQuit?.()
    } catch (error) {
      this.fail(error)
    }
  }

  async applyPending(): Promise<boolean> {
    const file = this.pendingFile()
    if (!existsSync(file)) return false
    let pending: PendingInstall
    try {
      pending = JSON.parse(readFileSync(file, 'utf-8')) as PendingInstall
    } catch {
      unlinkSync(file)
      throw new Error('marcador de atualização corrompido')
    }
    const updates = resolve(this.updatesDir())
    const target = resolve(String(pending?.path ?? ''))
    if (!target.startsWith(updates + sep) || !existsSync(target)) {
      unlinkSync(file)
      throw new Error('instalador pendente inválido')
    }
    if (hashFile(target) !== String(pending?.sha256 ?? '')) {
      unlinkSync(file)
      throw new Error('SHA-256 do instalador pendente não confere')
    }
    // `--updated` faz o NSIS encerrar o app antigo antes de substituir os arquivos;
    // `--force-run` relança o Demaestro ao final, mesmo em instalação silenciosa.
    const args = this.options.platform === 'win32' ? ['/S', '--updated', '--force-run'] : []
    // No Linux/macOS o instalador (AppImage/deb) precisa ser executável.
    if (this.options.platform !== 'win32') {
      try { chmodSync(target, 0o755) } catch { /* best-effort */ }
    }
    // O marcador só sai depois de o processo ser criado: se o spawn falhar, a
    // próxima abertura tenta de novo em vez de perder a atualização.
    const child = this.spawnFn(target, args)
    unlinkSync(file)
    child.on('error', (error: unknown) => this.emit({ status: 'error', message: String(error), progress: 0, downloadedPath: undefined }))
    child.on('exit', (code: number | null) => {
      if (code === 0) {
        try { unlinkSync(target) } catch { /* o NSIS pode já ter removido */ }
        this.options.onInstalled?.()
      } else {
        try { unlinkSync(target) } catch { /* limpeza best-effort */ }
        this.emit({ status: 'error', message: `instalador terminou com código ${code}`, progress: 0, downloadedPath: undefined })
      }
    })
    return true
  }

  startAutoCheck(intervalMs = 30 * 60 * 1000): void {
    this.stopAutoCheck()
    this.timer = setInterval(() => {
      void this.check().catch(() => {})
    }, intervalMs)
    this.timer.unref?.()
  }

  stopAutoCheck(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = undefined
  }
}
