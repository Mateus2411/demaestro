export type UpdateStatus = 'idle' | 'checking' | 'available' | 'downloading' | 'ready' | 'up-to-date' | 'error'

export interface ReleaseArtifact {
  url: string
  sha256: string
  size: number
}

export interface ReleaseManifest {
  version: string
  notes: string
  publishedAt: string
  artifact: ReleaseArtifact
}

export interface UpdateState {
  status: UpdateStatus
  currentVersion: string
  availableVersion: string
  notes: string
  progress: number
  message: string
  downloadedPath?: string
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])
const SHA256 = /^[a-f0-9]{64}$/i

/** Último release público, consultado pela API para evitar cache de asset trocado. */
export const DEFAULT_UPDATE_URL = 'https://api.github.com/repos/Mateus2411/demaestro/releases/latest'

/** Partes numéricas de uma versão, sem prefixo `v` nem sufixo pré-release. */
export function parseVersion(input: unknown): number[] {
  const text = String(input ?? '').trim().replace(/^v/i, '').split(/[-+]/)[0]
  if (!/^\d+(\.\d+)*$/.test(text)) return []
  const parts = text.split('.').map((part) => Number(part))
  if (parts.some((part) => !Number.isSafeInteger(part))) return []
  return parts
}

/** Verdadeiro apenas quando `candidate` é uma versão estável maior que `current`. */
export function isNewerVersion(candidate: unknown, current: unknown): boolean {
  const next = parseVersion(candidate)
  const old = parseVersion(current)
  if (!next.length || !old.length) return false
  const length = Math.max(next.length, old.length)
  for (let i = 0; i < length; i += 1) {
    const a = next[i] ?? 0
    const b = old[i] ?? 0
    if (a > b) return true
    if (a < b) return false
  }
  return false
}

/** Aceita https ou http somente em loopback; remove barras finais e credenciais. */
export function assertSafeUpdateUrl(input: unknown): string {
  const raw = String(input ?? '').trim().replace(/\/+$/, '')
  if (!raw) throw new Error('URL de atualização inválida')
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    throw new Error('URL de atualização inválida')
  }
  if (parsed.username || parsed.password) throw new Error('URL de atualização inválida')
  const loopback = LOOPBACK.has(parsed.hostname)
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && loopback)) {
    throw new Error('URL de atualização inválida')
  }
  return parsed.toString().replace(/\/+$/, '')
}

/** Verifica se a URL aponta para o último release da API do GitHub. */
export function isGitHubReleaseUrl(input: unknown): boolean {
  try {
    const url = new URL(assertSafeUpdateUrl(input))
    return url.hostname.toLowerCase() === 'api.github.com' && /\/releases\/latest$/.test(url.pathname)
  } catch {
    return false
  }
}

/** Localiza o asset `latest.json` na resposta da API de releases do GitHub. */
export function githubReleaseAssetUrl(release: unknown): string {
  const assets = (release as { assets?: unknown } | null)?.assets
  if (!Array.isArray(assets)) return ''
  const asset = assets.find((item: any) =>
    item?.name === 'latest.json' && typeof item?.browser_download_url === 'string')
  try {
    return asset ? assertSafeUpdateUrl(asset.browser_download_url) : ''
  } catch {
    return ''
  }
}

/** URL do manifesto: aceita a base do servidor, um latest.json direto ou a API de releases. */
export function manifestUrl(input: unknown): string {
  const base = assertSafeUpdateUrl(input)
  if (isGitHubReleaseUrl(base) || /(?:^|\/)(?:latest\.json|api\/releases\/latest)$/i.test(base)) return base
  return `${base}/api/releases/latest`
}

/** Artefato relativo ou absoluto, desde que na mesma origem do manifesto. */
export function resolveArtifactUrl(baseUrl: unknown, artifactUrl: unknown): string {
  const base = new URL(assertSafeUpdateUrl(baseUrl) + '/')
  const artifact = new URL(String(artifactUrl ?? '').trim(), base)
  assertSafeUpdateUrl(artifact.toString())
  if (artifact.origin !== base.origin) throw new Error('artefato de origem diferente do manifesto')
  return artifact.toString()
}

/** Valida o manifesto antes de qualquer download; retorna null quando inválido. */
export function normalizeManifest(raw: unknown): ReleaseManifest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const value = raw as Record<string, unknown>
  const version = String(value.version ?? '').trim().replace(/^v/i, '')
  if (!parseVersion(version).length) return null
  const artifactRaw = value.artifact
  if (!artifactRaw || typeof artifactRaw !== 'object' || Array.isArray(artifactRaw)) return null
  const artifact = artifactRaw as Record<string, unknown>
  const url = String(artifact.url ?? '').trim()
  const sha256 = String(artifact.sha256 ?? '').trim().toLowerCase()
  const size = Number(artifact.size)
  if (!url || !SHA256.test(sha256) || !Number.isFinite(size) || size <= 0) return null
  return {
    version,
    notes: typeof value.notes === 'string' ? value.notes.trim() : '',
    publishedAt: typeof value.publishedAt === 'string' ? value.publishedAt.trim() : '',
    artifact: { url, sha256, size }
  }
}

/** Texto curto para o painel e o CLI. */
export function updateMessage(state: UpdateState): string {
  switch (state.status) {
    case 'checking': return 'Verificando atualizações...'
    case 'available': return `Atualização disponível: ${state.availableVersion || 'nova versão'}.`
    case 'downloading': return `Baixando atualização... ${Math.round(state.progress)}%`
    case 'ready': return 'Atualização pronta. Ela será instalada na próxima abertura.'
    case 'up-to-date': return `O Demaestro está atualizado (${state.currentVersion || 'versão atual'}).`
    case 'error': return state.message || 'Falha ao verificar atualizações.'
    default: return state.message || `Versão atual: ${state.currentVersion || 'desconhecida'}.`
  }
}
