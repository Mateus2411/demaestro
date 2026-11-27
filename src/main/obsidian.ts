import * as fs from 'node:fs'
import * as path from 'node:path'
import { isSafeVaultFolderPath, isSafeVaultPath, normalizeVaultPath, previewFromMarkdown, titleFromVaultPath } from '../shared/obsidian'

export interface ObsidianNote {
  path: string
  title: string
  preview: string
  modified: number
}

export interface ObsidianStatus {
  connected: boolean
  path: string
  vault: boolean
  noteCount: number
}

function inside(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate)
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}

export class ObsidianVault {
  constructor(
    private readonly getRoot: () => string,
    private readonly openExternal: (url: string) => void = () => {}
  ) {}

  resolveRoot(raw: string): string | null {
    const value = normalizeVaultPath(raw)
    if (!value) return null
    const candidate = path.resolve(value)
    try {
      return fs.statSync(candidate).isDirectory() ? candidate : null
    } catch {
      return null
    }
  }

  isVault(root: string): boolean {
    try {
      return fs.statSync(path.join(root, '.obsidian')).isDirectory()
    } catch {
      return false
    }
  }

  status(): ObsidianStatus {
    const root = normalizeVaultPath(this.getRoot())
    if (!root) return { connected: false, path: '', vault: false, noteCount: 0 }
    const resolved = this.resolveRoot(root)
    if (!resolved) return { connected: false, path: root, vault: false, noteCount: 0 }
    return {
      connected: true,
      path: resolved,
      vault: this.isVault(resolved),
      noteCount: this.collect(500).length
    }
  }

  read(relative: string): string {
    const target = this.resolveInside(relative)
    if (!fs.existsSync(target)) throw new Error(`nota não encontrada no vault: ${relative}`)
    return fs.readFileSync(target, 'utf8')
  }

  write(relative: string, content: string): void {
    const target = this.resolveInside(relative)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, String(content ?? ''), 'utf8')
  }

  list(limit = 500): ObsidianNote[] {
    return this.collect(limit)
  }

  folders(limit = 500): string[] {
    const root = normalizeVaultPath(this.getRoot())
    const resolved = root ? this.resolveRoot(root) : null
    if (!resolved || limit <= 0) return []
    const folders: string[] = []
    const stack: { absolute: string; relative: string }[] = [{ absolute: resolved, relative: '' }]
    while (stack.length && folders.length < limit) {
      const dir = stack.shift() as { absolute: string; relative: string }
      let entries: fs.Dirent[] = []
      try {
        entries = fs.readdirSync(dir.absolute, { withFileTypes: true })
          .sort((a, b) => a.name.localeCompare(b.name))
      } catch {
        continue
      }
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue
        const relative = dir.relative ? `${dir.relative}/${entry.name}` : entry.name
        if (!isSafeVaultFolderPath(relative)) continue
        folders.push(relative)
        if (folders.length >= limit) break
        stack.push({ absolute: path.join(dir.absolute, entry.name), relative })
      }
    }
    return folders.sort((a, b) => a.localeCompare(b))
  }

  search(query: string, limit = 100): ObsidianNote[] {
    const needle = String(query ?? '').trim().toLowerCase()
    if (!needle) return []
    return this.collect(limit, needle)
  }

  open(relative?: string): string {
    const root = normalizeVaultPath(this.getRoot())
    const resolved = root ? this.resolveRoot(root) : null
    if (!resolved) throw new Error('Nenhum vault selecionado. Use: omaestri obsidian connect "caminho"')
    const params = [`vault=${encodeURIComponent(path.basename(resolved))}`]
    if (relative !== undefined && relative !== null && String(relative).trim()) {
      const safe = this.resolveInside(String(relative))
      const note = path.relative(resolved, safe).split(path.sep).join('/')
      params.push(`file=${encodeURIComponent(note)}`)
    }
    const url = `obsidian://open?${params.join('&')}`
    this.openExternal(url)
    return url
  }

  private currentRoot(): string {
    const root = normalizeVaultPath(this.getRoot())
    const resolved = root ? this.resolveRoot(root) : null
    if (!resolved) throw new Error('Nenhum vault selecionado. Use: omaestri obsidian connect "caminho"')
    return resolved
  }

  private resolveInside(relative: string): string {
    const root = this.currentRoot()
    if (!isSafeVaultPath(relative)) throw new Error('caminho fora do vault do obsidian')
    const target = path.resolve(root, relative)
    if (!inside(root, target)) throw new Error('caminho fora do vault do obsidian')
    const parent = path.dirname(target)
    if (fs.existsSync(parent)) {
      const realParent = fs.realpathSync(parent)
      if (!inside(root, realParent)) throw new Error('caminho fora do vault do obsidian')
    }
    if (fs.existsSync(target)) {
      const realTarget = fs.realpathSync(target)
      if (!inside(root, realTarget)) throw new Error('caminho fora do vault do obsidian')
    }
    return target
  }

  private collect(limit: number, query?: string): ObsidianNote[] {
    const root = normalizeVaultPath(this.getRoot())
    const resolved = root ? this.resolveRoot(root) : null
    if (!resolved || limit <= 0) return []
    const notes: ObsidianNote[] = []
    const stack: string[] = [resolved]
    while (stack.length && notes.length < limit) {
      const dir = stack.shift() as string
      const entries = fs.readdirSync(dir, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name))
      for (const entry of entries) {
        if (entry.name.startsWith('.')) continue
        const absolute = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          stack.push(absolute)
          continue
        }
        if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.md')) continue
        const relative = path.relative(resolved, absolute).split(path.sep).join('/')
        if (!isSafeVaultPath(relative)) continue
        const content = fs.readFileSync(absolute, 'utf8')
        if (query) {
          const haystack = `${relative}\n${content}`.toLowerCase()
          if (!haystack.includes(query)) continue
        }
        const stat = fs.statSync(absolute)
        notes.push({
          path: relative,
          title: titleFromVaultPath(relative),
          preview: previewFromMarkdown(content),
          modified: stat.mtimeMs
        })
        if (notes.length >= limit) break
      }
    }
    return notes
  }
}
