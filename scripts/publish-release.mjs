import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

function readArg(name, fallback = '') {
  const flag = `--${name}`
  const index = process.argv.indexOf(flag)
  if (index >= 0 && typeof process.argv[index + 1] === 'string') return process.argv[index + 1]
  return fallback
}

/** Manifesto versionado a partir de um instalador já gerado. */
export function buildManifest({ exePath, version, notes = '', publishedAt = new Date().toISOString(), artifactUrl = '' }) {
  const bytes = readFileSync(exePath)
  const cleanVersion = String(version ?? '').trim().replace(/^v/i, '')
  if (!/^\d+(\.\d+)*$/.test(cleanVersion)) throw new Error('versão inválida')
  return {
    version: cleanVersion,
    notes: String(notes ?? '').trim(),
    publishedAt,
    artifact: {
      url: artifactUrl || `/api/releases/download/${encodeURIComponent(basename(exePath))}`,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      size: bytes.length
    }
  }
}

/** Copia o exe e grava `latest.json` no diretório servido pelo servidor local. */
export function publishRelease({ exePath, version, notes, outDir, publishedAt, artifactUrl = '' }) {
  const manifest = buildManifest({ exePath, version, notes, publishedAt, artifactUrl })
  const dir = resolve(String(outDir))
  mkdirSync(dir, { recursive: true })
  copyFileSync(exePath, join(dir, basename(exePath)))
  const file = join(dir, 'latest.json')
  writeFileSync(`${file}.tmp`, JSON.stringify(manifest, null, 2), 'utf-8')
  renameSync(`${file}.tmp`, file)
  return manifest
}

function main() {
  const packageJson = JSON.parse(readFileSync(resolve('package.json'), 'utf-8'))
  const version = readArg('version', packageJson.version)
  const exePath = resolve(readArg('exe', join('dist', `Demaestro Setup ${version}.exe`)))
  const outDir = resolve(readArg('out', join('server', 'releases')))
  const manifest = publishRelease({ exePath, version, notes: readArg('notes'), outDir })
  console.log(`Release ${manifest.version} publicada em ${outDir}`)
  console.log(`SHA-256: ${manifest.artifact.sha256}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
