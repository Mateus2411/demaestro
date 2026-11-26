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

/** Human-readable title for a note stored in the vault. */
export function titleFromVaultPath(relative: string): string {
  const file = String(relative ?? '').split('/').pop() ?? ''
  return file.replace(/\.md$/i, '').replace(/[-_]+/g, ' ').trim() || 'Nota'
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
