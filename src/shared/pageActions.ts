export const PAGE_LIMITS = {
  selector: 500,
  term: 500,
  text: 10000,
  snapshot: 20000,
  matches: 100
} as const

export type PageActionName = 'snapshot' | 'find' | 'click' | 'fill' | 'press'

export interface PageActionRequest {
  portalId: string
  action: PageActionName
  selector?: string
  text?: string
  term?: string
  index?: number
  max?: number
}

export interface PageRunResult {
  portal: { id: string; name: string; url: string }
  origin: string
  action: PageActionName
  result: Record<string, unknown>
}

const ACTIONS: PageActionName[] = ['snapshot', 'find', 'click', 'fill', 'press']
const KEYS = ['Enter', 'Space']

function trimmed(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text || text.length > maxLength) return null
  return text
}

function integerIn(value: unknown, min: number, max: number, fallback: number): number | null {
  if (value === undefined || value === null || value === '') return fallback
  const n = typeof value === 'number' ? value : Number(String(value).trim())
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < min || n > max) return null
  return n
}

export function normalizePageAction(raw: unknown): PageActionRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Record<string, unknown>
  const action = String(value.action ?? '').trim().toLowerCase() as PageActionName
  if (!ACTIONS.includes(action)) return null
  const portalId = trimmed(value.portalId, 200)
  if (!portalId) return null

  const req: PageActionRequest = { portalId, action }

  if (action === 'snapshot' || action === 'find') {
    if (value.selector !== undefined) {
      const selector = trimmed(value.selector, PAGE_LIMITS.selector)
      if (!selector) return null
      req.selector = selector
    }
    const defaultMax = action === 'snapshot' ? PAGE_LIMITS.snapshot : 50
    const min = action === 'snapshot' ? 100 : 1
    const max = action === 'snapshot' ? PAGE_LIMITS.snapshot : PAGE_LIMITS.matches
    const parsed = integerIn(value.max, min, Number.MAX_SAFE_INTEGER, defaultMax)
    if (parsed === null) return null
    req.max = Math.min(max, parsed)
    if (action === 'find') {
      const term = trimmed(value.term, PAGE_LIMITS.term)
      if (!term) return null
      req.term = term
    }
    return req
  }

  const selector = trimmed(value.selector, PAGE_LIMITS.selector)
  if (!selector) return null
  req.selector = selector

  if (action === 'click') {
    const index = integerIn(value.index, 0, 99, 0)
    if (index === null) return null
    req.index = index
    return req
  }

  if (action === 'press') {
    if (typeof value.text !== 'string' || value.text.length > PAGE_LIMITS.text) return null
    const key = value.text === ' ' || value.text.trim().toLowerCase() === 'space' ? 'Space' : value.text.trim()
    if (!KEYS.includes(key)) return null
    req.text = key
    return req
  }

  const text = trimmed(value.text, PAGE_LIMITS.text)
  if (!text) return null
  req.text = text
  return req
}

const HELPERS = `
const esc = (s) => typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : String(s).replace(/[^a-zA-Z0-9_-]/g, '\\\\$&')
const txt = (el) => (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim()
const visible = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)
const stable = (el) => {
  if (el.id) return '#' + esc(el.id)
  const parts = []
  let node = el
  while (node && node.tagName && node !== document.documentElement && parts.length < 4) {
    let part = node.tagName.toLowerCase()
    const classes = String(node.className || '').split(/\\s+/).filter(Boolean).slice(0, 2)
    if (classes.length) part += classes.map((c) => '.' + esc(c)).join('')
    const parent = node.parentElement
    const siblings = parent ? Array.from(parent.children).filter((c) => c.tagName === node.tagName) : [node]
    part += ':nth-of-type(' + (siblings.indexOf(node) + 1) + ')'
    parts.unshift(part)
    node = parent
  }
  return parts.join(' > ')
}
const describe = (el) => ({ tag: el.tagName.toLowerCase(), text: txt(el).slice(0, 300), selector: stable(el) })
const isContainer = (el, content) => Array.from(el.children).some((child) => txt(child) === content)
const target = (selector, index) => {
  const list = Array.from(document.querySelectorAll(selector))
  return list.length ? list[Math.min(index || 0, list.length - 1)] : null
}
const setValue = (el, value) => {
  const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype
    : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
    : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : null
  if (proto) {
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set
    setter.call(el, value)
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: value }))
    el.dispatchEvent(new InputEvent('change', { bubbles: true, data: value }))
  } else if (el.isContentEditable) {
    el.textContent = value
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: value, inputType: 'insertText' }))
  }
}
const insertSpace = (el) => {
  if (el.isContentEditable) {
    el.textContent = (el.textContent || '') + ' '
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: ' ', inputType: 'insertText' }))
    return
  }
  const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
  if (!proto) return
  const setter = Object.getOwnPropertyDescriptor(proto, 'value') && Object.getOwnPropertyDescriptor(proto, 'value').set
  if (setter) setter.call(el, (el.value || '') + ' ')
  el.dispatchEvent(new InputEvent('input', { bubbles: true, data: ' ', inputType: 'insertText' }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}
const pressKey = (el, key) => {
  const space = key === 'Space'
  const options = {
    key: space ? ' ' : 'Enter',
    code: space ? 'Space' : 'Enter',
    keyCode: space ? 32 : 13,
    charCode: space ? 32 : 13,
    bubbles: true,
    cancelable: true
  }
  el.dispatchEvent(new KeyboardEvent('keydown', options))
  el.dispatchEvent(new KeyboardEvent('keypress', options))
  el.dispatchEvent(new KeyboardEvent('keyup', options))
  if (space) {
    const tag = String(el.tagName || '').toUpperCase()
    const type = String(el.type || '').toLowerCase()
    const nonTextInput = ['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color']
    if (el.isContentEditable || tag === 'TEXTAREA' || (tag === 'INPUT' && !nonTextInput.includes(type))) insertSpace(el)
    else if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT' || el.getAttribute?.('role') === 'button') el.click()
    return
  }
  const form = el.form || (typeof el.closest === 'function' ? el.closest('form') : null)
  if (form && typeof form.requestSubmit === 'function') form.requestSubmit()
  else if (form) {
    const submit = form.querySelector('button[type="submit"], input[type="submit"]')
    if (submit) submit.click()
  }
}
const state = (el) => ({ target: el ? describe(el) : null, url: location.href, title: document.title })
`

export function buildPageScript(req: PageActionRequest): string {
  const selector = JSON.stringify(req.selector ?? '')
  const term = JSON.stringify(req.term ?? '')
  const text = JSON.stringify(req.text ?? '')
  const index = JSON.stringify(req.index ?? 0)
  const max = JSON.stringify(req.max ?? 50)

  let body: string
  switch (req.action) {
    case 'snapshot':
      body = `
  const roots = ${req.selector ? `Array.from(document.querySelectorAll(${selector}))` : '[document.body || document.documentElement]'}
  const nodes = (sel) => roots.flatMap((root) => Array.from(root.querySelectorAll(sel))).filter(visible).slice(0, 40).map(describe)
  const headingSource = roots[0] && typeof roots[0].querySelector === 'function' ? roots[0] : document
  const heading = roots.length ? headingSource.querySelector('h1, h2, [role="heading"]') : null
  return {
    title: document.title,
    url: location.href,
    heading: heading ? txt(heading) : '',
    text: roots.map((root) => txt(root)).join(' ').slice(0, ${JSON.stringify(req.max ?? PAGE_LIMITS.snapshot)}),
    buttons: nodes('button, [role="button"], input[type="button"], input[type="submit"]'),
    links: nodes('a[href]'),
    inputs: nodes('input, textarea, select, [contenteditable="true"]'),
    forms: nodes('form')
  }`
      break
    case 'find': {
      const roots = req.selector ? `Array.from(document.querySelectorAll(${selector}))` : '[document.body || document.documentElement]'
      body = `
  const roots = ${roots}
  const matches = []
  const seen = new Set()
  const need = ${term}.toLowerCase()
  for (const root of roots) {
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      if (matches.length >= ${max}) break
      if (seen.has(el) || !visible(el)) continue
      seen.add(el)
      const content = txt(el)
      if (!content || !content.toLowerCase().includes(need)) continue
      if (el === document.body || el === document.documentElement || isContainer(el, content)) continue
      matches.push(describe(el))
    }
  }
  return { title: document.title, url: location.href, matches }`
      break
    }
    case 'click':
      body = `
  const el = target(${selector}, ${index})
  if (!el) return { error: 'elemento não encontrado', url: location.href, title: document.title }
  el.click()
  return state(el)`
      break
    case 'fill':
      body = `
  const el = target(${selector}, 0)
  if (!el) return { error: 'elemento não encontrado', url: location.href, title: document.title }
  setValue(el, ${text})
  return state(el)`
      break
    case 'press':
      body = `
  const el = target(${selector}, 0)
  if (!el) return { error: 'elemento não encontrado', url: location.href, title: document.title }
  pressKey(el, ${text})
  return state(el)`
  }

  return `(() => {${HELPERS}
try {
${body}
} catch (error) {
  const message = error && error.name === 'SyntaxError'
    ? 'seletor inválido'
    : 'falha na ação: ' + String(error && error.message ? error.message : error)
  return { error: message, url: location.href, title: document.title }
}
})()`
}

export function normalizePageResult(raw: unknown, maxChars: number): Record<string, unknown> {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {}
  const limit = Number.isFinite(maxChars) && maxChars > 0 ? Math.floor(maxChars) : PAGE_LIMITS.snapshot
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string') result[key] = value.slice(0, limit)
    else if (Array.isArray(value)) result[key] = value.slice(0, PAGE_LIMITS.matches).map((item) => normalizePageResult(item, limit))
    else if (value && typeof value === 'object') result[key] = normalizePageResult(value, limit)
    else result[key] = value
  }
  return result
}
