# Polimento visual dos diálogos da vault Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** deixar o editor de nota, o explorador e o chat de preset visualmente refinados, sem mudar comportamento.

**Architecture:** mudanças pequenas de JSX nos três diálogos para semântica e ornamentos (mark, eyebrow, contadores, estados vazios), com CSS escopado às classes existentes. Nenhum componente novo compartilhado, nenhuma dependência e nenhuma alteração de IPC/store.

**Tech Stack:** React + TypeScript, CSS puro, Vitest com `renderToStaticMarkup`, Electron/React existente.

**Spec:** `docs/superpowers/specs/2026-11-27-vault-dialogs-design.md`

**Execução:** nativa, sem perguntas ao usuário (ele pediu explicitamente para apenas fazer).

## Global Constraints

- UI em português; CSS puro; ícones SVG inline de `./Icons`; sem novas dependências.
- Preservar IDs, textos e ações existentes; toolbar principal continua com exatamente 8 botões.
- Usar tokens CSS existentes e funcionar nos temas light, dark e system.
- Respeitar `prefers-reduced-motion` (regra global já existente).
- Commits locais apenas; sem push, merge ou redeploy.

## Review Focus

- Vault desconectado: aviso continua visível e acionável nos três diálogos — teste SSR existente de "Nenhum vault selecionado" em `tests/vault-compose-ui.test.ts` e `tests/vault-explorer-ui.test.ts`.
- Estado vazio do chat sem terminal: mensagem de orientação continua presente — teste SSR em `tests/preset-chat-ui.test.ts`.
- Alterações não salvas: texto e cor continuam distinguíveis — teste SSR em `tests/vault-explorer-ui.test.ts`.
- IDs de automação e rótulos de botões: nenhum renomeado — testes SSR existentes dos três diálogos.
- Responsividade estreita e dark theme: regras escopadas não podem vazar para o restante do app — novos testes de CSS escopado.

---

### Task 1: editor de nota no vault

**Files:**
- Modify: `src/renderer/src/canvas/VaultComposeDialog.tsx`
- Modify: `src/renderer/src/styles.css`
- Test: `tests/vault-compose-ui.test.ts`

**Interfaces:**
- Consumes: `VaultTree`, `MarkdownPreview`, `api.vaultStatus/vaultList/vaultRead/vaultWrite/ask`.
- Produces: marcação com `.dialog-mark`, `.dialog-eyebrow`, `.dialog-path`, `.note-column-count`, `.vault-chat-empty`; IDs inalterados.

- [ ] **Step 1: escrever teste que falha**

Em `tests/vault-compose-ui.test.ts`, no teste de renderização, adicionar asserções:
`expect(html).toContain('class="dialog-mark"')`, `expect(html).toContain('Vault · Obsidian')`, `expect(html).toContain('class="dialog-path"')`, `expect(html).toContain('note-column-count')`, `expect(html).toContain('vault-chat-empty')`.

- [ ] **Step 2: verificar RED**

Run: `npx vitest run tests/vault-compose-ui.test.ts`
Expected: falha com "expected ... to contain 'class=\"dialog-mark\"'".

- [ ] **Step 3: implementar JSX e CSS do editor**

Em `VaultComposeDialog.tsx`: envolver o título com mark/eyebrow; transformar a linha de destino em `.dialog-path` com ícone e `id="vault-note-path"` intacto; adicionar `.note-column-count` na árvore e no cabeçalho de "Conteúdo"; adicionar `.vault-chat-empty` com ícone no log vazio; manter todos os IDs e textos antigos.
Em `styles.css`, na seção "Vault note workspace", adicionar regras escopadas para `.dialog-mark`, `.dialog-eyebrow`, `.dialog-path`, `.note-column-count`, `.note-field-head`, `.vault-chat-empty`, foco do textarea e item ativo da árvore com barra de acento. Usar `accent-soft`, `surface-muted` e transições ≤180ms.

- [ ] **Step 4: verificar GREEN e suíte**

Run: `npx vitest run tests/vault-compose-ui.test.ts && npm test && npm run typecheck`
Expected: todos passam.

- [ ] **Step 5: commit**

`git add src/renderer/src/canvas/VaultComposeDialog.tsx src/renderer/src/styles.css tests/vault-compose-ui.test.ts`
`git commit -m "feat: refinar editor de nota no vault"`

### Task 2: explorador da vault

**Files:**
- Modify: `src/renderer/src/canvas/VaultExplorerDialog.tsx`
- Modify: `src/renderer/src/styles.css`
- Test: `tests/vault-explorer-ui.test.ts`

**Interfaces:**
- Consumes: `api.vaultStatus/vaultList/vaultFolders/vaultRead/vaultWrite/vaultOpen`, `VaultTree`, `MarkdownPreview`.
- Produces: `.vault-explorer-stats`, `.vault-explorer-status`, `.vault-explorer-empty`, `.dialog-mark`/`.dialog-eyebrow` reutilizados; IDs inalterados.

- [ ] **Step 1: escrever teste que falha**

Em `tests/vault-explorer-ui.test.ts`, adicionar: `expect(html).toContain('Vault · Explorador')`, `expect(html).toContain('vault-explorer-stats')`, `expect(html).toContain('vault-explorer-status')`, `expect(html).toContain('vault-explorer-empty')`.

- [ ] **Step 2: verificar RED**

Run: `npx vitest run tests/vault-explorer-ui.test.ts`
Expected: falha com "expected ... to contain 'Vault · Explorador'".

- [ ] **Step 3: implementar JSX e CSS do explorador**

Em `VaultExplorerDialog.tsx`: cabeçalho com mark, eyebrow e `.vault-explorer-stats` (notas/pastas); manter caminho e `.note-workspace-path`; árvore vazia com `.vault-explorer-empty`; meta com `.vault-explorer-status` contendo ponto decorativo e o texto exato "Sem alterações"/"Alterações não salvas"; resumo da prévia com ícone.
Em `styles.css`, na seção "Vault explorer", estilizar stats como pills, status com dot (não só cor), empty state com ícone, foco da busca e item ativo da árvore. Escopo restrito a `.vault-explorer`.

- [ ] **Step 4: verificar GREEN e suíte**

Run: `npx vitest run tests/vault-explorer-ui.test.ts && npm test && npm run typecheck`
Expected: todos passam.

- [ ] **Step 5: commit**

`git add src/renderer/src/canvas/VaultExplorerDialog.tsx src/renderer/src/styles.css tests/vault-explorer-ui.test.ts`
`git commit -m "feat: refinar explorador da vault"`

### Task 3: chat de preset

**Files:**
- Modify: `src/renderer/src/canvas/PresetChatDialog.tsx`
- Modify: `src/renderer/src/styles.css`
- Test: `tests/preset-chat-ui.test.ts`

**Interfaces:**
- Consumes: `api.ask`, `api.vaultStatus`, `useSettings`, `useWorkspace`, `PRESETS`.
- Produces: `.chat-header`, `.chat-context`, `.chat-empty-state`, `.chat-avatar`, `.chat-help`, `.chat-typing`; IDs e textos antigos preservados.

- [ ] **Step 1: escrever teste que falha**

Em `tests/preset-chat-ui.test.ts`, adicionar: `expect(html).toContain('class="chat-header"')`, `expect(html).toContain('Agente · Preset')`, `expect(html).toContain('chat-empty-state')`, `expect(html).toContain('chat-help')`, `expect(html).toContain('aria-label="Fechar chat"')`.

- [ ] **Step 2: verificar RED**

Run: `npx vitest run tests/preset-chat-ui.test.ts`
Expected: falha com "expected ... to contain 'class=\"chat-header\"'".

- [ ] **Step 3: implementar JSX e CSS do chat**

Em `PresetChatDialog.tsx`: header com mark/eyebrow/título e botão `aria-label="Fechar chat"`; intro preservada; seletor de agente dentro de `.chat-context`; log vazio com `.chat-empty-state`; mensagens com `.chat-avatar` e role; sugestões com ícone; composer com `.chat-help`; indicador `.chat-typing` quando `busy`; rodapé preservado.
Em `styles.css`, na seção do chat, estilizar faixas, cartões de mensagem, avatares, empty state, sugestões, composer, dica e typing dots, com animação curta e `prefers-reduced-motion` já global.

- [ ] **Step 4: verificar GREEN e suíte**

Run: `npx vitest run tests/preset-chat-ui.test.ts && npm test && npm run typecheck`
Expected: todos passam.

- [ ] **Step 5: commit**

`git add src/renderer/src/canvas/PresetChatDialog.tsx src/renderer/src/styles.css tests/preset-chat-ui.test.ts`
`git commit -m "feat: refinar chat de preset"`

### Task 4: verificação final

**Files:** nenhum.

- [ ] **Step 1: rodar verificação completa e capturar log**

```bash
$log = 'C:\Users\keila\AppData\Local\Temp\opencode\demaestro-vault-dialogs-final.log'
& {
  npm run typecheck 2>&1 | Out-String | Write-Output; "TYPECHECK_EXIT=$LASTEXITCODE"
  npm test 2>&1 | Out-String | Write-Output; "TEST_EXIT=$LASTEXITCODE"
  npm run build:dir 2>&1 | Out-String | Write-Output; "BUILD_DIR_EXIT=$LASTEXITCODE"
  npm run build 2>&1 | Out-String | Write-Output; "BUILD_EXIT=$LASTEXITCODE"
  git status --short | Out-String | Write-Output; "GIT_STATUS_ABOVE"
} *> $log
```

Expected: quatro `_EXIT=0`, suíte verde e `git status --short` vazio.
