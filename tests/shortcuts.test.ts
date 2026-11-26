import { describe, it, expect } from 'vitest'
import { isRenameShortcut, isSettingsShortcut, shouldCaptureCanvasSpace } from '../src/shared/shortcuts'

describe('settings shortcut', () => {
  it('matches Ctrl+, even when focus is inside a field', () => {
    expect(isSettingsShortcut({ ctrlKey: true, key: ',' })).toBe(true)
  })

  it('ignores comma without Ctrl and other Ctrl keys', () => {
    expect(isSettingsShortcut({ ctrlKey: false, key: ',' })).toBe(false)
    expect(isSettingsShortcut({ ctrlKey: true, key: 'n' })).toBe(false)
  })
})

describe('rename shortcut', () => {
  it('matches F2 only', () => {
    expect(isRenameShortcut({ key: 'F2' })).toBe(true)
    expect(isRenameShortcut({ key: 'f2' })).toBe(false)
    expect(isRenameShortcut({ key: 'Enter' })).toBe(false)
    expect(isRenameShortcut({})).toBe(false)
  })
})

describe('canvas space capture', () => {
  it('captures space on the empty canvas for panning', () => {
    expect(shouldCaptureCanvasSpace({ tagName: 'DIV' })).toBe(true)
    expect(shouldCaptureCanvasSpace(null)).toBe(true)
  })

  it('never steals space from text fields, webviews or editable content', () => {
    for (const target of [
      { tagName: 'INPUT' },
      { tagName: 'TEXTAREA' },
      { tagName: 'SELECT' },
      { tagName: 'WEBVIEW' },
      { tagName: 'DIV', isContentEditable: true },
      { tagName: 'SPAN', closest: () => ({ tagName: 'INPUT' }) }
    ]) {
      expect(shouldCaptureCanvasSpace(target)).toBe(false)
    }
  })
})
