import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs'
import path from 'node:path'

export function createStore(rootDir) {
  const root = path.resolve(String(rootDir))

  function resolvePath(relPath) {
    const p = String(relPath)
    return path.isAbsolute(p) ? p : path.join(root, p)
  }

  function readJSON(relPath, fallback) {
    const file = resolvePath(relPath)
    try {
      if (!existsSync(file)) return fallback
      const raw = readFileSync(file, 'utf-8')
      if (!raw.trim()) return fallback
      return JSON.parse(raw)
    } catch {
      return fallback
    }
  }

  function writeJSON(relPath, value) {
    const file = resolvePath(relPath)
    const dir = path.dirname(file)
    mkdirSync(dir, { recursive: true })
    const tmp = `${file}.tmp`
    writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf-8')
    renameSync(tmp, file)
  }

  function accountDir(emailHash) {
    const dir = path.join(root, String(emailHash))
    mkdirSync(dir, { recursive: true })
    return dir
  }

  return { readJSON, writeJSON, accountDir, rootDir: root }
}