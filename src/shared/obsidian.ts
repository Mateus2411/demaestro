import { normalizeNodeTitle } from './nodeNames'

/** Removes surrounding whitespace and quotes from a configured vault path. */
export function normalizeVaultPath(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  const value = raw.trim()
  if (value.length >= 2) {
    const first = value[0]
    const last = value[value.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return value.slice(1, -1).trim()
    }
  }
  return value
}

/** Converts a canvas note title into a safe relative Markdown filename. */
export function vaultNotePath(rawTitle: string): string {
  const base = normalizeNodeTitle(rawTitle)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '')
  return `${base && base.toLowerCase() !== '.obsidian' ? base : 'Nota'}.md`
}

/** Accepts only relative Markdown paths inside a vault. */
export function isSafeVaultPath(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  const value = raw.trim()
  if (!value || value.length > 500 || value.includes('\u0000') || value.includes('\\')) return false
  if (value.startsWith('/') || /^[a-zA-Z]:/.test(value)) return false
  if (!value.toLowerCase().endsWith('.md')) return false
  return value.split('/').every((part) => part && part !== '.' && part !== '..' && !part.startsWith('.'))
}

/** Accepts only relative folder paths inside a vault. */
export function isSafeVaultFolderPath(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  const value = raw.trim()
  if (!value || value.length > 500 || value.includes('\u0000') || value.includes('\\')) return false
  if (value.startsWith('/') || /^[a-zA-Z]:/.test(value)) return false
  return value.split('/').every((part) => part && part !== '.' && part !== '..' && !part.startsWith('.'))
}

/** Human-readable title for a note stored in the vault. */
export function titleFromVaultPath(relative: string): string {
  const file = String(relative ?? '').split('/').pop() ?? ''
  return file.replace(/\.md$/i, '').replace(/[-_]+/g, ' ').trim() || 'Nota'
}

/**
 * Resolves where a note should be written. A loaded note keeps its exact
 * filename while its title is unchanged; a new note or a changed title uses
 * the safe Markdown filename derived from the title.
 */
export function noteDestinationPath(title: string, folder: string, sourcePath = ''): string {
  const source = typeof sourcePath === 'string' ? sourcePath.trim() : ''
  if (isSafeVaultPath(source) && titleFromVaultPath(source) === String(title ?? '').trim()) {
    return source
  }
  const file = vaultNotePath(title)
  return folder ? `${folder}/${file}` : file
}

export interface VaultTreeNode {
  path: string
  name: string
  folders: VaultTreeNode[]
  notes: { path: string; title: string }[]
}

function ensureFolder(root: VaultTreeNode, relative: string): VaultTreeNode {
  const parts = relative.split('/')
  let node = root
  parts.forEach((part, index) => {
    let child = node.folders.find((folder) => folder.name === part)
    if (!child) {
      child = {
        path: parts.slice(0, index + 1).join('/'),
        name: part,
        folders: [],
        notes: []
      }
      node.folders.push(child)
    }
    node = child
  })
  return node
}

/** Builds a nested folder tree from safe relative Markdown paths. */
export function buildVaultTree(paths: string[], folders: string[] = []): VaultTreeNode {
  const root: VaultTreeNode = { path: '', name: 'vault', folders: [], notes: [] }

  for (const raw of paths) {
    const relative = String(raw ?? '')
    if (!isSafeVaultPath(relative)) continue
    const parts = relative.split('/')
    parts.pop()
    const node = parts.length ? ensureFolder(root, parts.join('/')) : root
    node.notes.push({ path: relative, title: titleFromVaultPath(relative) })
  }

  for (const raw of folders) {
    if (!isSafeVaultFolderPath(raw)) continue
    ensureFolder(root, String(raw).trim())
  }

  const sort = (node: VaultTreeNode): VaultTreeNode => ({
    ...node,
    folders: node.folders.map(sort).sort((a, b) => a.name.localeCompare(b.name)),
    notes: [...node.notes].sort((a, b) => a.title.localeCompare(b.title))
  })
  return sort(root)
}

/** Short single-line preview used by `obsidian list` and `obsidian search`. */
export function previewFromMarkdown(content: string): string {
  return String(content ?? '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[`*_>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
}
