import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SettingsDialog } from '../src/renderer/src/canvas/SettingsDialog'

describe('settings dialog', () => {
  it('exposes every settings group with accessible controls', () => {
    const html = renderToStaticMarkup(createElement(SettingsDialog, { open: true, onClose: () => {} }))
    for (const label of ['Tema', 'Mostrar grade', 'Tamanho da fonte do terminal',
      'Preset padrão', 'Bus de mensagens', 'Origens permitidas', 'Timeout de resposta']) {
      expect(html).toContain(label)
    }
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-modal="true"')
  })

  it('moves focus to the first control when opened', () => {
    const html = renderToStaticMarkup(createElement(SettingsDialog, { open: true, onClose: () => {} }))
    expect(html).toContain('autofocus=""')
  })

  it('renders nothing when closed', () => {
    expect(renderToStaticMarkup(createElement(SettingsDialog, { open: false, onClose: () => {} }))).toBe('')
  })
})
