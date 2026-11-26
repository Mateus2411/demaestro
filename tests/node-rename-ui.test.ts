import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src/renderer/src', file), 'utf8')
}

describe('node rename UI', () => {
  it('offers F2 and role suggestions without hijacking text fields', () => {
    const app = source('App.tsx')
    expect(app).toContain('isRenameShortcut(event)')
    expect(app).toContain("demaestro:rename-node")
    expect(app).toContain('NODE_NAME_SUGGESTIONS')
    expect(app).toContain('datalist id="demaestro-node-names"')
    const guard = app.indexOf("['INPUT', 'TEXTAREA', 'SELECT', 'WEBVIEW']")
    expect(guard).toBeGreaterThan(-1)
    expect(app.indexOf('isRenameShortcut(event)')).toBeGreaterThan(guard)
  })

  it('puts a rename button on the context toolbar', () => {
    const code = source('canvas/ContextToolbar.tsx')
    expect(code).toContain('aria-label="Renomear selecionado (F2)"')
    expect(code).toContain('title="Renomear selecionado (F2)"')
    expect(code).toContain("'demaestro:rename-node'")
    expect(code).toContain('<Icon name="text" size={14} />')
  })

  it('uses the shared suggestion list and a bounded inline title field', () => {
    const shell = source('canvas/NodeShell.tsx')
    expect(shell).toContain('list="demaestro-node-names"')
    expect(shell).toContain('maxLength={NODE_TITLE_MAX}')
    expect(shell).toContain('normalizeNodeTitle(titleDraft)')
  })
})
