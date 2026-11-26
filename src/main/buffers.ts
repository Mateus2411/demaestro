// Small text helpers for terminal output.

// Strip ANSI escape sequences (colors, cursor movement, OSC, etc.).
export function stripAnsi(s: string): string {
  if (!s) return ''
  return s
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '') // OSC
    .replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '') // CSI
    .replace(/\x1b[()][0-9A-Za-z]/g, '') // charset
    .replace(/\x1b[#%=>]/g, '')
    .replace(/\x1b./g, '')
}

// Return the last `n` lines of `s`.
export function tailLines(s: string, n: number): string {
  if (n <= 0) return ''
  const lines = s.split('\n')
  const start = Math.max(0, lines.length - n)
  return lines.slice(start).join('\n')
}