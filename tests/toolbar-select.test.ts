import { describe, it, expect, beforeEach } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Toolbar, selectToolState } from '../src/renderer/src/canvas/Toolbar'
import { useWorkspace } from '../src/renderer/src/store'
import { createEmptyWorkspace } from '../src/shared/workspace'

const source = readFileSync(resolve(__dirname, '../src/renderer/src/canvas/Toolbar.tsx'), 'utf8')

function selectButtonMarkup(): string {
  const html = renderToStaticMarkup(createElement(Toolbar))
  return html.match(/<button[^>]*aria-label="Selecionar"[^>]*>/)?.[0] ?? ''
}

function selectButtonSource(): string {
  const labelIndex = source.indexOf('aria-label="Selecionar"')
  const start = source.lastIndexOf('<button', labelIndex)
  const end = source.indexOf('</button>', labelIndex)
  return source.slice(start, end)
}

describe('toolbar select tool', () => {
  beforeEach(() => {
    useWorkspace.setState({
      workspace: { ...createEmptyWorkspace(), nodes: [] },
      selectedId: null,
      connectFrom: null
    })
  })

  it('marks Select active when connect mode is off', () => {
    const button = selectButtonMarkup()
    expect(button).toContain('class="toolbar-icon active"')
    expect(button).toContain('aria-pressed="true"')
  })

  it('marks Select inactive while connect mode is on', () => {
    expect(selectToolState('node-a')).toEqual({ active: false, pressed: false })
    expect(selectToolState(null)).toEqual({ active: true, pressed: true })
  })

  it('clears connect mode when Select is clicked', () => {
    expect(selectButtonSource()).toContain('onClick={() => useWorkspace.getState().setConnectFrom(null)}')
  })
})
