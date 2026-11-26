import { describe, it, expect } from 'vitest'
import { resolvePreset } from '../src/main/presets'
import { PtyManager, PtyBuffer, stripAnsi } from '../src/main/pty'

describe('resolvePreset', () => {
  it('shell', () => {
    expect(resolvePreset('shell')).toEqual({ file: 'powershell.exe', args: ['-NoLogo', '-NoExit'] })
  })
  it('claude', () => {
    expect(resolvePreset('claude')).toEqual({ file: 'powershell.exe', args: ['-NoLogo', '-NoExit', '-Command', 'claude'] })
  })
})

describe('stripAnsi', () => {
  it('removes color codes', () => {
    expect(stripAnsi('\x1b[31mred\x1b[0m')).toBe('red')
  })
})

describe('PtyBuffer mark/since', () => {
  it('returns text since mark and strips ansi', () => {
    const b = new PtyBuffer()
    b.append('before \x1b[32mGREEN\x1b[0m')
    const m = b.mark()
    b.append(' after \x1b[31mRED\x1b[0m')
    expect(b.since(m)).toBe(' after RED')
  })
})

describe('PtyManager', () => {
  it('instantiates', () => {
    const p = new PtyManager()
    expect(p.list()).toEqual([])
  })
})