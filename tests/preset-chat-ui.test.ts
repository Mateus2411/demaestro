import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PresetChatDialog } from '../src/renderer/src/canvas/PresetChatDialog'

function source(file: string): string {
  return readFileSync(resolve(__dirname, '../src/renderer/src', file), 'utf8')
}

describe('chat de preset', () => {
  it('oferece agente, campo de mensagem e log', () => {
    const html = renderToStaticMarkup(createElement(PresetChatDialog, { open: true, onClose: () => {} }))
    expect(html).toContain('class="chat-header"')
    expect(html).toContain('Agente · Preset')
    expect(html).toContain('chat-empty-state')
    expect(html).toContain('chat-help')
    expect(html).toContain('aria-label="Fechar chat"')
    expect(html).toContain('id="preset-chat-agent"')
    expect(html).toContain('id="preset-chat-input"')
    expect(html).toContain('id="preset-chat-send"')
    expect(html).toContain('id="preset-chat-log"')
    expect(html).toContain('Aplicar como padrão')
  })

  it('monta o prompt estruturado, salva no vault e aplica preset padrão', () => {
    const chat = source('canvas/PresetChatDialog.tsx')
    expect(chat).toContain('Objetivo / Comando / Prompt inicial / Critérios')
    expect(chat).toContain('api.ask(')
    expect(chat).toContain('api.vaultWrite(')
    expect(chat).toContain('vaultNotePath(')
    expect(chat).toContain('setSettings({ defaultPreset')
    expect(chat).toContain('preset-chat-default')
    expect(chat).toContain('Abra um terminal')
  })

  it('é aberto pelo dock rápido', () => {
    const app = source('App.tsx')
    expect(app).toContain('demaestro:open-preset-chat')
    const quick = source('canvas/QuickActions.tsx')
    expect(quick).toContain('Chat de preset')
    expect(quick).toContain('demaestro:open-preset-chat')
  })
})
