export function isSettingsShortcut(event: { ctrlKey?: boolean; key?: string }): boolean {
  return Boolean(event.ctrlKey && event.key === ',')
}

const TEXT_ENTRY_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'WEBVIEW'])

/** Space is the canvas pan modifier, except while typing or inside a web page. */
export function shouldCaptureCanvasSpace(target: unknown): boolean {
  if (!target || typeof target !== 'object') return true
  const el = target as { tagName?: string; isContentEditable?: boolean; closest?: (s: string) => unknown }
  if (el.isContentEditable) return false
  const tags = [el.tagName ?? '', '[contenteditable="true"]', 'webview']
  if (typeof el.closest === 'function' && tags.some((tag) => Boolean(el.closest?.(tag)))) return false
  return !TEXT_ENTRY_TAGS.has(el.tagName ?? '')
}
