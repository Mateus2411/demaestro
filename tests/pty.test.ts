import { describe, it, expect, vi } from 'vitest'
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

  it('interrupts a live session with Ctrl+C', () => {
    const manager = new PtyManager()
    const write = vi.fn()
    ;(manager as any).sessions.set('t1', {
      id: 't1', pty: { write }, exited: false, status: 'running',
      buffer: new PtyBuffer(), statusTimer: null, lastMark: 0, lastOutputAt: 0
    })
    expect(manager.interrupt('t1')).toBe(true)
    expect(write).toHaveBeenCalledWith('\x03')
    expect(manager.interrupt('missing')).toBe(false)
  })
})