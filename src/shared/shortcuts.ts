export function isSettingsShortcut(event: { ctrlKey?: boolean; key?: string }): boolean {
  return Boolean(event.ctrlKey && event.key === ',')
}

/** F2 starts inline rename of the selected node. */
export function isRenameShortcut(event: { key?: string }): boolean {
  return event.key === 'F2'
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
