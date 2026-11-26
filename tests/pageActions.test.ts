import { describe, it, expect } from 'vitest'
import {
  PAGE_LIMITS,
  buildPageScript,
  normalizePageAction,
  normalizePageResult
} from '../src/shared/pageActions'

describe('pageActions', () => {
  it('normalizes a valid action with defaults', () => {
    expect(normalizePageAction({ action: 'click', portalId: 'p1', selector: 'button', index: 2 }))
      .toEqual({ portalId: 'p1', action: 'click', selector: 'button', index: 2 })
    expect(normalizePageAction({ action: 'find', portalId: ' p1 ', term: ' ola ', max: 999 }))
      .toEqual({ portalId: 'p1', action: 'find', term: 'ola', max: 100 })
  })

  it('rejects unknown actions, missing portal and oversized fields', () => {
    expect(normalizePageAction({ action: 'eval', portalId: 'p1' })).toBeNull()
    expect(normalizePageAction({ action: 'snapshot', portalId: '' })).toBeNull()
    expect(normalizePageAction({ action: 'fill', portalId: 'p1', selector: 'x'.repeat(501), text: 'ok' })).toBeNull()
    expect(normalizePageAction({ action: 'fill', portalId: 'p1', selector: '#q', text: 'x'.repeat(10001) })).toBeNull()
    expect(normalizePageAction({ action: 'click', portalId: 'p1', selector: '#q', index: 100 })).toBeNull()
  })

  it('builds a fill script compatible with controlled inputs', () => {
    const fill = buildPageScript({ portalId: 'p1', action: 'fill', selector: '#q', text: 'ola' })
    expect(fill).toContain('HTMLInputElement.prototype')
    expect(fill).toContain('InputEvent')
    expect(fill).toContain('change')
  })

  it('builds a press script that actually submits the form', () => {
    const enter = buildPageScript({ portalId: 'p1', action: 'press', selector: '#q', text: 'Enter' })
    expect(enter).toContain('requestSubmit')
  })

  it('builds snapshot and find scripts without caller code', () => {
    const snapshot = buildPageScript({ portalId: 'p1', action: 'snapshot' })
    expect(snapshot).toContain('querySelectorAll')
    expect(snapshot).toContain('heading')
    const find = buildPageScript({ portalId: 'p1', action: 'find', term: 'ola' })
    expect(find).toContain('match')
    expect(find).toContain('selector')
  })

  it('honors snapshot selector and max', () => {
    const snapshot = buildPageScript({ portalId: 'p1', action: 'snapshot', selector: 'main', max: 500 })
    expect(snapshot).toContain('"main"')
    expect(snapshot).toContain('slice(0, 500)')
  })

  it('reports invalid selectors in Portuguese', () => {
    const script = buildPageScript({ portalId: 'p1', action: 'snapshot' })
    expect(script).toContain('seletor inválido')

    // Chromium throws a DOMException named SyntaxError, not an instanceof SyntaxError.
    const invalid = Object.assign(new Error("Failed to execute 'querySelectorAll'"), { name: 'SyntaxError' })
    const fakeDocument = {
      title: 'Teste',
      body: {},
      documentElement: {},
      querySelectorAll: () => { throw invalid },
      querySelector: () => { throw invalid }
    }
    const run = new Function(
      'document', 'location', 'CSS', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement',
      'return ' + script
    )
    const result = run(fakeDocument, { href: 'https://exemplo.test' }, undefined, () => {}, () => {}, () => {})
    expect(result).toMatchObject({ error: 'seletor inválido' })
    expect(result.error).not.toContain('Failed to execute')
  })

  it('searches every matching scope and prefers specific elements', () => {
    const find = buildPageScript({ portalId: 'p1', action: 'find', term: 'ola', selector: 'main' })
    expect(find).toContain('querySelectorAll("main")')
    expect(find).toContain('isContainer')
  })

  it('accepts Enter and Space for press, and nothing else', () => {
    expect(normalizePageAction({ action: 'press', portalId: 'p1', selector: '#q', text: 'Enter' })).not.toBeNull()
    expect(normalizePageAction({ action: 'press', portalId: 'p1', selector: '#q', text: 'Space' })).toMatchObject({ text: 'Space' })
    expect(normalizePageAction({ action: 'press', portalId: 'p1', selector: '#q', text: ' ' })).toMatchObject({ text: 'Space' })
    expect(normalizePageAction({ action: 'press', portalId: 'p1', selector: '#q', text: 'Tab' })).toBeNull()
    expect(normalizePageAction({ action: 'press', portalId: 'p1', selector: '#q', text: 'Escape' })).toBeNull()
  })

  it('inserts a real space into editable targets and activates buttons', () => {
    const script = buildPageScript({ portalId: 'p1', action: 'press', selector: '#q', text: 'Space' })
    expect(script).toContain("' '")
    expect(script).toContain('inputType: \'insertText\'')
    expect(script).toContain('.click()')

    class FakeTextArea {
      private _value = 'abc'
      get value() { return this._value }
      set value(next: string) { this._value = next }
      tagName = 'TEXTAREA'
      type = 'textarea'
      id = 'q'
      innerText = 'abc'
      className = ''
      parentElement = null
      isContentEditable = false
      events: { type: string; data?: string }[] = []
      dispatchEvent(event: { type: string; data?: string }) { this.events.push(event); return true }
      getAttribute() { return null }
      closest() { return null }
    }
    class FakeKeyboardEvent {
      type: string
      data?: string
      constructor(type: string, options: { data?: string }) { this.type = type; this.data = options.data }
    }
    const el = new FakeTextArea()
    const run = new Function(
      'document', 'location', 'HTMLInputElement', 'HTMLTextAreaElement', 'InputEvent', 'Event', 'KeyboardEvent',
      'return ' + script
    )
    const result = run(
      { querySelectorAll: () => [el], title: 'Teste' },
      { href: 'https://exemplo.test' },
      class {}, FakeTextArea,
      FakeKeyboardEvent, FakeKeyboardEvent, FakeKeyboardEvent
    )
    expect(result.error).toBeUndefined()
    expect(el.value).toBe('abc ')
    expect(el.events.map((e) => e.type)).toContain('input')
    expect(el.events.some((e) => e.type === 'input' && e.data === ' ')).toBe(true)

    const button = {
      tagName: 'BUTTON', type: 'button', id: 'ok', className: '', innerText: 'OK',
      parentElement: null, isContentEditable: false, clicks: 0,
      dispatchEvent() { return true }, getAttribute() { return null }, closest() { return null },
      click() { this.clicks++ }
    }
    const runButton = new Function('document', 'location', 'KeyboardEvent', 'return ' + script)
    const buttonResult = runButton(
      { querySelectorAll: () => [button], title: 'Teste' },
      { href: 'https://exemplo.test' }, FakeKeyboardEvent
    )
    expect(buttonResult.error).toBeUndefined()
    expect(button.clicks).toBe(1)
  })

  it('generates syntactically valid scripts for every action', () => {
    const requests = [
      { portalId: 'p1', action: 'snapshot' },
      { portalId: 'p1', action: 'find', term: 'ola' },
      { portalId: 'p1', action: 'click', selector: '#ok' },
      { portalId: 'p1', action: 'fill', selector: '#q', text: 'a"b' },
      { portalId: 'p1', action: 'press', selector: '#q', text: 'Enter' }
    ] as const
    for (const request of requests) {
      expect(() => new Function(buildPageScript(request as any))).not.toThrow()
    }
  })

  it('exposes the documented limits', () => {
    expect(PAGE_LIMITS.selector).toBe(500)
    expect(PAGE_LIMITS.term).toBe(500)
    expect(PAGE_LIMITS.text).toBe(10000)
    expect(PAGE_LIMITS.snapshot).toBe(20000)
    expect(PAGE_LIMITS.matches).toBe(100)
  })

  it('normalizes and truncates result values', () => {
    const result = normalizePageResult({ title: 'x'.repeat(30000), count: 3 }, 20)
    expect(result.title).toBe('x'.repeat(20))
    expect(result.count).toBe(3)
  })
})
