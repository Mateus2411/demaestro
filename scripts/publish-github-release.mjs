import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { buildManifest } from './publish-release.mjs'

function readArg(name, fallback = '') {
  const flag = `--${name}`
  const index = process.argv.indexOf(flag)
  if (index >= 0 && typeof process.argv[index + 1] === 'string') return process.argv[index + 1]
  return fallback
}

/** URL do instalador relativa à origem github.com, aceita por resolveArtifactUrl. */
export function githubArtifactUrl({ repo, version, exePath }) {
  const owner = String(repo ?? '').trim().replace(/^\/+|\/+$/g, '')
  const tag = `v${String(version ?? '').trim().replace(/^v/i, '')}`
  // O electron-builder publica o asset com pontos onde o arquivo local tem espaços.
  const name = encodeURIComponent(basename(String(exePath)).replace(/\s+/g, '.'))
  if (!owner || !name) throw new Error('repo ou instalador inválido')
  return `/${owner}/releases/download/${tag}/${name}`
}

function main() {
  const packageJson = JSON.parse(readFileSync(resolve('package.json'), 'utf-8'))
  const version = readArg('version', packageJson.version).replace(/^v/i, '')
  const repo = readArg('repo', 'Mateus2411/demaestro')
  const exePath = resolve(readArg('exe', join('dist', `Demaestro Setup ${version}.exe`)))
  const tag = `v${version}`
  const manifest = buildManifest({
    exePath,
    version,
    notes: readArg('notes', `Versão ${version} do Demaestro.`),
    artifactUrl: githubArtifactUrl({ repo, version, exePath })
  })

  const dir = mkdtempSync(join(tmpdir(), 'demaestro-release-'))
  const file = join(dir, 'latest.json')
  writeFileSync(file, JSON.stringify(manifest, null, 2), 'utf-8')
  try {
    execFileSync('gh', ['release', 'upload', tag, file, '--clobber', '--repo', repo], { stdio: 'inherit' })
    console.log(`Manifesto publicado em ${tag}: latest.json`)
    console.log(`SHA-256: ${manifest.artifact.sha256}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
