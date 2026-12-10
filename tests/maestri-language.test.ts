import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'

const css = readFileSync('src/renderer/src/styles.css', 'utf8')

function block(selector: string): string {
  const start = css.indexOf(`\n${selector} {`)
  if (start < 0) return ''
  return css.slice(start + 1, css.indexOf('}', start))
}

describe('linguagem visual do Maestri', () => {
  it('mantém o canvas visível atrás dos diálogos', () => {
    const overlay = block('.dialog-overlay')
    expect(overlay).toContain('background: var(--scrim)')
    expect(overlay).not.toContain('backdrop-filter')
  })

  it('usa diálogos com hairline e sombra contida', () => {
    const dialog = block('.dialog')
    expect(dialog).toContain('border: 1px solid var(--border)')
    expect(dialog).toContain('border-radius: 12px')
    expect(dialog).toContain('box-shadow: var(--dialog-shadow)')
  })

  it('dá peso à ação primária e contorno às secundárias', () => {
    const primary = block('.btn-primary')
    const secondary = block('.btn-secondary')
    expect(primary).toContain('background: var(--accent)')
    expect(primary).toContain('color: var(--on-accent)')
    expect(primary).toContain('font-weight: 600')
    expect(block('.btn-primary, .btn-secondary')).toContain('height: 30px')
    expect(secondary).toContain('border: 1px solid var(--border)')
    expect(secondary).toContain('color: var(--text-secondary)')
    expect(block('.btn-primary, .btn-secondary')).toContain('white-space: nowrap')
  })

  it('usa eyebrows neutros em caixa de sentença', () => {
    for (const selector of [
      '.chat-dialog .dialog-eyebrow',
      '.note-workspace .dialog-eyebrow',
      '.vault-explorer .dialog-eyebrow'
    ]) {
      const rule = block(selector)
      expect(rule, selector).toContain('color: var(--text-tertiary)')
      expect(rule, selector).not.toContain('text-transform: uppercase')
    }
  })

  it('mantém o rodapé do chat em uma única linha', () => {
    expect(block('.chat-dialog .chat-footer')).toContain('flex-wrap: nowrap')
    expect(block('.chat-dialog .chat-preset')).toContain('white-space: nowrap')
  })

  it('usa sidebar flutuante menta e ícone de pasta neutro', () => {
    expect(block('.workspace-sidebar')).toContain(
      'background: linear-gradient(180deg, var(--sidebar-gradient-start), var(--sidebar-gradient-end))'
    )
    expect(block('.workspace-card-icon')).toContain('color: var(--text-secondary)')
  })

  it('desenha o grid do canvas com pontos finos', () => {
    expect(block('.canvas::before')).toContain(
      'radial-gradient(circle at 1px 1px, var(--grid) 1px, transparent 0)'
    )
  })

  it('trata avisos da vault como notas neutras', () => {
    for (const color of ['#fff1f1', '#e2a7a7', '#f0f6ff', '#a9c7ea', '#382020', '#1c2b3d']) {
      expect(css, `cor ${color}`).not.toContain(color)
    }
    expect(block('.vault-callout')).toContain('var(--text-secondary)')
    expect(block('.vault-node-alert')).toContain('var(--text-secondary)')
  })

  it('mantém o dock de ações fora da sidebar', () => {
    expect(block('.quick-dock')).toContain('left: 260px')
    expect(block('.app.sidebar-hidden .quick-dock')).toContain('left: 12px')
  })

  it('usa uma única régua horizontal nos diálogos', () => {
    for (const selector of ['.chat-dialog', '.note-workspace', '.vault-explorer']) {
      expect(block(selector), selector).toContain('padding: 0')
    }
    expect(block('.note-workspace .dialog-actions')).toContain('border-top: 1px solid var(--border)')
    expect(block('.vault-callout')).toContain('margin: 0 18px 14px')
  })

  it('dá peso e estado desabilitado às ações', () => {
    expect(block('.btn-primary')).toContain('background: var(--accent)')
    expect(block('.btn-primary')).toContain('font-weight: 600')
    expect(block('.btn-secondary')).toContain('border: 1px solid var(--border)')
    expect(block('.btn-primary:disabled, .btn-secondary:disabled')).toContain('opacity: 1')
  })

  it('mantém o rótulo do agente junto do controle', () => {
    expect(block('.chat-dialog .chat-row')).toContain('justify-content: flex-start')
    expect(block('.chat-dialog .chat-preset .btn-secondary')).toContain('margin-left: 12px')
  })

  it('não foca a busca de um explorador vazio', () => {
    const source = readFileSync('src/renderer/src/canvas/VaultExplorerDialog.tsx', 'utf8')
    expect(source).not.toContain('searchRef.current?.focus()')
    expect(source).toContain('Nenhuma nota no vault.')
  })

  it('colapsa o explorador sem vault num único aviso', () => {
    expect(block('.vault-explorer.vault-explorer-empty-state')).toContain('min-height: 320px')
    expect(block('.vault-explorer.vault-explorer-empty-state')).toContain('height: auto')
    expect(block('.vault-explorer.vault-explorer-empty-state .dialog-path')).toContain('display: none')
    expect(block('.vault-explorer.vault-explorer-empty-state #vault-explorer-save')).toContain('display: none')
  })

  it('mantém o estado vazio do canvas compacto', () => {
    expect(block('.empty-title')).toContain('font-size: 15px')
    expect(block('.empty-card')).toContain('height: 32px')
  })

  it('evita alças de redimensionamento dentro dos diálogos', () => {
    expect(block('.note-workspace-editor .compose-content')).toContain('resize: none')
    expect(block('.vault-explorer-editor .compose-content')).toContain('resize: none')
    expect(block('.vault-chat-input')).toContain('resize: none')
  })

  it('mantém o corpo do compose dentro da régua dos diálogos', () => {
    expect(block('.note-workspace-body')).toContain('margin: 0 18px 14px')
    expect(block('.note-workspace-tree, .note-workspace-editor, .note-workspace-chat')).toContain('padding: 12px')
  })

  it('mantém desabilitados legíveis e distintos', () => {
    const disabled = block('.btn-primary:disabled, .btn-secondary:disabled')
    expect(disabled).toContain('background: var(--surface-muted)')
    expect(disabled).toContain('color: var(--text-tertiary)')
    expect(disabled).toContain('opacity: 1')
  })

  it('oferece ação no estado vazio do explorador', () => {
    const source = readFileSync('src/renderer/src/canvas/VaultExplorerDialog.tsx', 'utf8')
    expect(source).toContain('vault-explorer-setup')
    expect(block('.vault-explorer.vault-explorer-empty-state #vault-explorer-save')).toContain('display: none')
    expect(block('.vault-explorer:not(.vault-explorer-empty-state) .vault-explorer-setup')).toContain('display: none')
  })

  it('separa o rótulo da dica nos cards do empty state', () => {
    expect(block('.empty-card')).toContain('width: 210px')
    expect(block('.empty-shortcut')).toContain('border-left: 1px solid var(--border)')
  })

  it('mantém a prévia ao lado do título da coluna', () => {
    const source = readFileSync('src/renderer/src/canvas/VaultComposeDialog.tsx', 'utf8')
    const title = source.indexOf('<div className="note-column-title"><Icon name="note" size={13} /> Nota Markdown</div>')
    const preview = source.indexOf('note-preview-details')
    expect(title).toBeGreaterThan(-1)
    expect(preview).toBeGreaterThan(title)
    expect(source.slice(title, preview)).not.toContain('note-field-label')
  })
})
