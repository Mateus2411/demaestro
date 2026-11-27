export function isSettingsShortcut(event: { ctrlKey?: boolean; key?: string }): boolean {
  return Boolean(event.ctrlKey && event.key === ',')
}

/** F2 starts inline rename of the selected node. */
export function isRenameShortcut(event: { key?: string }): boolean {
  return event.key === 'F2'
}

/** Ctrl+K / Cmd+K opens the command palette (caller guards text fields). */
export function isCommandPaletteShortcut(event: {
  ctrlKey?: boolean
  metaKey?: boolean
  key?: string
}): boolean {
  return Boolean((event.ctrlKey || event.metaKey) && event.key?.toLowerCase() === 'k')
}

const TEXT_ENTRY_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'WEBVIEW'])

/** True for text fields, webviews and descendants of editable containers. */
export function isTextEntryTarget(target: unknown): boolean {
  if (!target || typeof target !== 'object') return false
  const el = target as { tagName?: string; isContentEditable?: boolean; closest?: (s: string) => unknown }
  if (el.isContentEditable) return true
  const tags = [el.tagName ?? '', '[contenteditable="true"]', 'webview']
  if (typeof el.closest === 'function' && tags.some((tag) => Boolean(el.closest?.(tag)))) return true
  return TEXT_ENTRY_TAGS.has(el.tagName ?? '')
}

/** Space is the canvas pan modifier, except while typing or inside a web page. */
export function shouldCaptureCanvasSpace(target: unknown): boolean {
  return !isTextEntryTarget(target)
}
