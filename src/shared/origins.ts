export function normalizeOrigin(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) return ''
  if (text === 'null') return 'null'
  try {
    const url = new URL(text)
    return url.protocol === 'file:' ? 'null' : url.origin
  } catch {
    return ''
  }
}

export function originAllowed(origin: unknown, allowed: string[]): boolean {
  const value = normalizeOrigin(origin)
  if (!value) return false
  if (allowed.includes('*')) return true
  return allowed.some((item) => item === '*' || normalizeOrigin(item) === value)
}
