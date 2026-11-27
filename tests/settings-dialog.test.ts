import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SettingsDialog } from '../src/renderer/src/canvas/SettingsDialog'
import { PRESETS, PRESET_IDS } from '../src/shared/types'

describe('settings dialog', () => {
  it('exposes every settings group with accessible controls', () => {
    const html = renderToStaticMarkup(createElement(SettingsDialog, { open: true, onClose: () => {} }))
    for (const label of ['Tema', 'Mostrar grade', 'Tamanho da fonte do terminal',
      'Preset padrão', 'Bus de mensagens', 'Origens permitidas', 'Timeout de resposta',
      'Controle de portal', 'Permitir controle de portais', 'Timeout de ação',
      'Obsidian', 'Escolher vault…', 'Nenhum vault selecionado']) {
      expect(html).toContain(label)
    }
    expect(html).toContain('id="settings-page-control"')
    expect(html).toContain('id="settings-page-timeout"')
    expect(html).toContain('id="settings-vault-path"')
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

  it('renders localized preset labels', () => {
    const html = renderToStaticMarkup(createElement(SettingsDialog, { open: true, onClose: () => {} }))
    for (const id of PRESET_IDS) expect(html).toContain(PRESETS[id].label)
  })
})
