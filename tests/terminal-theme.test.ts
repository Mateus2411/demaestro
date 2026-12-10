import { describe, it, expect } from 'vitest'
import { TERMINAL_THEME, terminalOptions, terminalOptionsFor } from '../src/renderer/src/canvas/terminalTheme'

describe('terminal theme', () => {
  it('uses the refined dark xterm palette', () => {
    expect(TERMINAL_THEME).toMatchObject({
      background: '#1c1c1e',
      foreground: '#e5e5e7',
      cursor: '#0a84ff',
      cursorAccent: '#1c1c1e',
      selectionBackground: 'rgba(10,132,255,.30)'
    })
    expect(TERMINAL_THEME.red).toBe('#ff453a')
    expect(TERMINAL_THEME.green).toBe('#32d74b')
    expect(TERMINAL_THEME.brightCyan).toBe('#64d2ff')
  })

  it('exposes compact xterm options', () => {
    expect(terminalOptions).toMatchObject({
      cursorBlink: true,
      fontSize: 12.5,
      fontFamily: expect.stringContaining('Cascadia Code'),
      theme: TERMINAL_THEME
    })
  })

  it('faz o cursor seguir o accent do tema', () => {
    expect(terminalOptionsFor(13).theme?.cursor).toBe('#0a84ff')
    expect(terminalOptionsFor(13, '#ff0000').theme?.cursor).toBe('#ff0000')
  })
})
