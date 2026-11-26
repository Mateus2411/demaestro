import { describe, it, expect } from 'vitest'
import { isSettingsShortcut } from '../src/shared/shortcuts'

describe('settings shortcut', () => {
  it('matches Ctrl+, even when focus is inside a field', () => {
    expect(isSettingsShortcut({ ctrlKey: true, key: ',' })).toBe(true)
  })

  it('ignores comma without Ctrl and other Ctrl keys', () => {
    expect(isSettingsShortcut({ ctrlKey: false, key: ',' })).toBe(false)
    expect(isSettingsShortcut({ ctrlKey: true, key: 'n' })).toBe(false)
  })
})
