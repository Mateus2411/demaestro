import type { ITerminalOptions, ITheme } from '@xterm/xterm'

export const TERMINAL_THEME: ITheme = {
  background: '#1c1c1e',
  foreground: '#e5e5e7',
  cursor: '#0a84ff',
  cursorAccent: '#1c1c1e',
  selectionBackground: 'rgba(10,132,255,.30)',
  black: '#1c1c1e',
  red: '#ff453a',
  green: '#32d74b',
  yellow: '#ffd60a',
  blue: '#0a84ff',
  magenta: '#bf5af2',
  cyan: '#64d2ff',
  white: '#e5e5e7',
  brightBlack: '#636366',
  brightRed: '#ff6961',
  brightGreen: '#4cd964',
  brightYellow: '#ffd480',
  brightBlue: '#5ac8fa',
  brightMagenta: '#d066f5',
  brightCyan: '#64d2ff',
  brightWhite: '#ffffff'
}

export const terminalOptions: ITerminalOptions = {
  cursorBlink: true,
  fontSize: 12.5,
  fontFamily: '"Cascadia Code", "SF Mono", Consolas, monospace',
  lineHeight: 1.25,
  theme: TERMINAL_THEME,
  allowTransparency: false
}

export function terminalOptionsFor(fontSize: number, accent = '#0a84ff'): ITerminalOptions {
  return { ...terminalOptions, fontSize, theme: { ...TERMINAL_THEME, cursor: accent } }
}
