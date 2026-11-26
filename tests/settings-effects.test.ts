import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { effectiveGridOpacity } from '../src/renderer/src/canvas/visualMath'
import { terminalOptionsFor } from '../src/renderer/src/canvas/terminalTheme'
import NewTerminalDialog from '../src/renderer/src/canvas/NewTerminalDialog'
import { useSettings } from '../src/renderer/src/settings'

describe('settings take effect', () => {
  it('hides the canvas grid when disabled', () => {
    expect(effectiveGridOpacity(1, true)).toBe(1)
    expect(effectiveGridOpacity(1, false)).toBe(0)
  })

  it('uses the configured terminal font size', () => {
    expect(terminalOptionsFor(17).fontSize).toBe(17)
  })

  it('starts a new terminal with the configured default preset', () => {
    useSettings.getState().setSettings({ defaultPreset: 'claude' })
    const html = renderToStaticMarkup(createElement(NewTerminalDialog, {
      open: true, onClose: () => {}, onCreate: () => {}
    }))
    const chunk = html.split('<button').find((part) => part.includes('Claude Code'))
    expect(chunk).toContain('aria-checked="true"')
    useSettings.getState().setSettings({ defaultPreset: 'shell' })
  })
})
