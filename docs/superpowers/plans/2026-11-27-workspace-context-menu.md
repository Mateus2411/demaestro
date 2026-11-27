# Menu de contexto dos workspaces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir abrir e gerenciar workspaces com clique direito dentro de Configurações.

**Architecture:** Estado local em `SettingsDialog` guarda a posição e o workspace do menu; um `div` flutuante reusa `activate`, `addWorkspace`, `rename`, `duplicate`, `remove` e `setStartup` já existentes. Sem mudanças em API, store ou persistência.

**Tech Stack:** React + TypeScript + CSS puro; Vitest com render estático e checagem de fonte.

**Spec:** `docs/superpowers/specs/2026-11-27-workspace-context-menu-design.md`

## Global Constraints
- UI em português.
- Nenhuma dependência nova.
- Toolbar principal continua com exatamente 8 botões.
- Preservar clique esquerdo, botões atuais, registro e atalhos existentes.

## Review Focus
- Clique direito no item abre menu com o workspace daquele item, não o selecionado: teste de fonte com `onContextMenu` no `.workspace-item` e `id: item.workspace.id`.
- Clique direito na lista vazia só oferece criar: teste de fonte com `onContextMenu` no `.workspace-list` e `id: null`.
- `Excluir` desabilitado com um único workspace: teste de fonte com `disabled={registry.workspaces.length < 2}` no item do menu.
- `Esc` e clique fora fecham o menu: teste de fonte com `demaestro:close-workspace-menu` e listener de `mousedown` no `document`.
- Nenhuma dependência nova: `package.json` não muda; verificado por `git status`.

---

### Task 1: Menu de contexto em Configurações

**Files:**
- Modify: `src/renderer/src/canvas/SettingsDialog.tsx`
- Modify: `src/renderer/src/styles.css`
- Create: `tests/workspace-context-menu.test.ts`

**Interfaces:**
- Consumes: `activate`, `addWorkspace`, `rename`, `duplicate`, `remove`, `setStartup` de `SettingsDialog`; `WorkspaceRegistry` de `@shared/workspaces`.
- Produces: nenhuma interface pública nova.

- [ ] **Step 1: Escrever teste que falha**

```ts
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const code = readFileSync(resolve(__dirname, '../src/renderer/src/canvas/SettingsDialog.tsx'), 'utf8')

describe('menu de contexto de workspaces', () => {
  it('abre no item e usa o workspace clicado', () => {
    expect(code).toContain('onContextMenu=')
    expect(code).toContain('id: item.workspace.id')
    expect(code).toContain('workspace-context-menu')
    expect(code).toContain('Abrir workspace')
    expect(code).toContain('Criar novo workspace')
    expect(code).toContain('Renomear…')
    expect(code).toContain('Duplicar')
    expect(code).toContain('Excluir')
    expect(code).toContain('Abrir ao iniciar')
  })

  it('fecha com Esc, clique fora e após ação', () => {
    expect(code).toContain("'demaestro:close-workspace-menu'")
    expect(code).toContain("document.addEventListener('mousedown'")
    expect(code).toContain('setWorkspaceMenu(null)')
  })
})
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npx vitest run tests/workspace-context-menu.test.ts`
Expected: FAIL com "expected ... to contain 'workspace-context-menu'"

- [ ] **Step 3: Implementar estado, handlers e menu**

Em `SettingsDialog`, adicionar `workspaceMenu: { x, y, id: string | null } | null`, `openWorkspaceMenu(event, id)`, `closeWorkspaceMenu` via evento `demaestro:close-workspace-menu`, listener de `mousedown` no `document` fora do menu, `onContextMenu` no `.workspace-item` e no `.workspace-list`, e renderizar o menu flutuante com as seis ações reaproveitando as funções existentes.

- [ ] **Step 4: Estilizar o menu**

Em `styles.css`, adicionar `.workspace-context-menu` com `position: fixed`, fundo, borda, sombra leve, `z-index` acima do diálogo e `.workspace-context-menu button` com largura total e alinhamento à esquerda.

- [ ] **Step 5: Rodar teste e suíte**

Run: `npx vitest run tests/workspace-context-menu.test.ts && npm test && npm run typecheck`
Expected: todos PASS

- [ ] **Step 6: Commitar**

```bash
git add src/renderer/src/canvas/SettingsDialog.tsx src/renderer/src/styles.css tests/workspace-context-menu.test.ts docs/superpowers/specs/2026-11-27-workspace-context-menu-design.md docs/superpowers/plans/2026-11-27-workspace-context-menu.md
git commit -m "feat: menu de contexto para workspaces"
```

### Task 2: Verificação final

- [ ] **Step 1: Rodar verificação completa**

Run: `npm run typecheck && npm test && npm run build:dir && npm run build`
Expected: exits 0 e `git status --short` vazio.
