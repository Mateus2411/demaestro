export function isSettingsShortcut(event: { ctrlKey?: boolean; key?: string }): boolean {
  return Boolean(event.ctrlKey && event.key === ',')
}
