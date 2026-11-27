# Vault Explorer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar um explorador leve da vault com pastas reais, busca e edição Markdown no local.

**Architecture:** `ObsidianVault.folders()` e `api.vaultFolders()` expõem diretórios seguros; `buildVaultTree` viu a aceitar pastas; `VaultTree.tsx` centraliza a árvore; `VaultExplorerDialog.tsx` faz a edição e é aberto pelo dock e pela paleta.

**Tech Stack:** TypeScript, React, Electron IPC, SVG inline, CSS puro, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-vault-explorer-design.md`

## Global Constraints
- Nenhuma dependência nova.
- Toolbar principal continua com exatamente 8 botões.
- Sem mudança em workspaces, `Connection`, persistência ou contrato de notas do canvas.
- UI e mensagens em português.
- Caminhos de vault continuam restritos a arquivos/pastas relativos, sem `.` ou `..`.

## Review Focus
- Pasta vazia aparece na árvore: teste com `buildVaultTree([], ['Vazia/Sub'])`.
- Pastas ocultas e travessia `..` não aparecem: testes de `isSafeVaultFolderPath` e `ObsidianVault.folders()`.
- Busca não remove pastas da árvore e filtra notas por título/caminho: teste de fonte pinando `query.trim().toLowerCase()`, `notes.filter` e `buildVaultTree(filtered.map...)`.
- Edição suja só habilita salvar: teste de fonte com `dirty` e `disabled={!selectedPath || !dirty || saving}`.
- Abrir no Obsidian usa o caminho selecionado: teste de fonte com `api.vaultOpen(selectedPath)`.

---

### Task 1: listar pastas e aceitá-las na árvore

**Files:**
- Modify: `src/shared/obsidian.ts`
- Modify: `src/main/obsidian.ts`
- Modify: `src/main/index.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/renderer/src/api.ts`
- Test: `tests/obsidian-shared.test.ts`, `tests/vault-tree.test.ts`, `tests/obsidian-vault.test.ts`

**Interfaces:**
- Produces: `isSafeVaultFolderPath(raw: unknown): raw is string`
- Produces: `buildVaultTree(paths: string[], folders?: string[]): VaultTreeNode`
- Produces: `ObsidianVault.folders(limit?: number): string[]`
- Produces: `api.vaultFolders(): Promise<string[]>`

- [ ] **Step 1: Escrever testes que falham**

Em `tests/obsidian-shared.test.ts`:
```ts
it('accepts safe relative folder paths', () => {
  expect(isSafeVaultFolderPath('Projetos/Sub')).toBe(true)
})

it('rejects folder paths that could leave the vault', () => {
  for (const candidate of ['', '../x', 'a/../b', '/x', 'C:\\x', '.obsidian', 'a/.git/b']) {
    expect(isSafeVaultFolderPath(candidate)).toBe(false)
  }
})
```

Em `tests/vault-tree.test.ts`:
```ts
it('includes empty folders without duplicating folder paths from notes', () => {
  const tree = buildVaultTree(['Projetos/Alpha.md'], ['Projetos', 'Vazio/Sub'])
  expect(tree.folders.map((f) => f.name)).toEqual(['Projetos', 'Vazio'])
  expect(tree.folders[0].notes.map((n) => n.title)).toEqual(['Alpha'])
  expect(tree.folders[1].folders[0].path).toBe('Vazio/Sub')
})
```

Em `tests/obsidian-vault.test.ts`:
```ts
it('lists real folders and skips hidden ones', () => {
  fs.mkdirSync(path.join(tmp, 'Projetos', 'Sub'), { recursive: true })
  fs.mkdirSync(path.join(tmp, '.obsidian'))
  expect(new ObsidianVault(() => tmp, vi.fn()).folders()).toEqual(['Projetos', 'Projetos/Sub'])
})
```

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npx vitest run tests/obsidian-shared.test.ts tests/vault-tree.test.ts tests/obsidian-vault.test.ts`
Expected: FAIL com funções ausentes.

- [ ] **Step 3: Implementar validação, árvore, listagem e IPC**

`isSafeVaultFolderPath` segue as regras de `isSafeVaultPath`, mas sem exigir `.md` e recusando `.obsidian` em qualquer nível. `buildVaultTree` recebe `folders = []` e cria nós para cada caminho seguro antes da ordenação existente. `ObsidianVault.folders()` percorre diretórios com `readdirSync({ withFileTypes: true })`, ignora nomes que começam com `.`, normaliza para `/` e ordena. Registrar `vault:folders` no main, `vaultFolders` no preload e no `api` do renderer.

- [ ] **Step 4: Rodar testes e suíte**

Run: `npx vitest run tests/obsidian-shared.test.ts tests/vault-tree.test.ts tests/obsidian-vault.test.ts && npm test && npm run typecheck`
Expected: todos PASS.

- [ ] **Step 5: Commitar**

```bash
git add src/shared/obsidian.ts src/main/obsidian.ts src/main/index.ts src/preload/index.ts src/renderer/src/api.ts tests/obsidian-shared.test.ts tests/vault-tree.test.ts tests/obsidian-vault.test.ts
git commit -m "feat: listar pastas reais da vault"
```

### Task 2: extrair árvore compartilhada

**Files:**
- Create: `src/renderer/src/canvas/VaultTree.tsx`
- Modify: `src/renderer/src/canvas/VaultComposeDialog.tsx`
- Test: `tests/vault-compose-ui.test.ts`, `tests/vault-tree-component.test.ts`

**Interfaces:**
- Consumes: `VaultTreeNode` de `@shared/obsidian`.
- Produces: `VaultTree(props: { node: VaultTreeNode; activeFolder?: string; activePath?: string; onFolder?: (path: string) => void; onNote(note: { path: string; title: string }): void }): React.ReactElement`

- [ ] **Step 1: Escrever testes que falham**

```ts
const html = renderToStaticMarkup(createElement(VaultTree, {
  node: buildVaultTree(['Pasta/Nota.md']),
  onNote: () => {}
}))
expect(html).toContain('Pasta')
expect(html).toContain('Nota')
```
E em `tests/vault-compose-ui.test.ts`:
```ts
expect(compose).toContain("from './VaultTree'")
expect(compose).not.toContain('function TreeBranch(')
```

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npx vitest run tests/vault-tree-component.test.ts tests/vault-compose-ui.test.ts`
Expected: FAIL com módulo ausente/assertiva de fonte.

- [ ] **Step 3: Mover `TreeBranch` para `VaultTree.tsx`**

Manter os mesmos ids/classes/ícones e tornar `onFolder` opcional: quando ausente, a pasta é um `<span>` com o mesmo conteúdo visual. Atualizar o compositor para importar e renderizar `VaultTree`.

- [ ] **Step 4: Rodar testes e suíte**

Run: `npx vitest run tests/vault-tree-component.test.ts tests/vault-compose-ui.test.ts && npm test && npm run typecheck`
Expected: todos PASS.

- [ ] **Step 5: Commitar**

```bash
git add src/renderer/src/canvas/VaultTree.tsx src/renderer/src/canvas/VaultComposeDialog.tsx tests/vault-tree-component.test.ts tests/vault-compose-ui.test.ts
git commit -m "refactor: compartilhar arvore da vault"
```

### Task 3: explorador, entrada e estilo

**Files:**
- Create: `src/renderer/src/canvas/VaultExplorerDialog.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/canvas/QuickActions.tsx`
- Modify: `src/renderer/src/canvas/commands.ts`
- Modify: `src/renderer/src/styles.css`
- Modify: `README.md`
- Test: `tests/vault-explorer-ui.test.ts`, `tests/command-palette.test.ts`

**Interfaces:**
- Consumes: `api.vaultStatus()`, `api.vaultList()`, `api.vaultFolders()`, `api.vaultRead()`, `api.vaultWrite()`, `api.vaultOpen()`, `VaultTree`, `MarkdownPreview`.
- Produces: evento `demaestro:open-vault-explorer`.

- [ ] **Step 1: Escrever testes que falham**

```ts
const html = renderToStaticMarkup(createElement(VaultExplorerDialog, { open: true, onClose: () => {} }))
expect(html).toContain('aria-label="Explorador da vault"')
expect(html).toContain('id="vault-explorer-search"')
expect(html).toContain('id="vault-explorer-tree"')
expect(html).toContain('Selecione uma nota na árvore para editar.')
expect(html).toContain('Salvar alterações')
expect(html).toContain('Abrir no Obsidian')
```
E asserções de fonte para dock/paleta/App/CSS/API conforme Review Focus.

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npx vitest run tests/vault-explorer-ui.test.ts tests/command-palette.test.ts`
Expected: FAIL com módulo ausente e lista de comandos diferente.

- [ ] **Step 3: Implementar diálogo, entrada e estilo**

`VaultExplorerDialog` carrega status/notas/pastas em paralelo ao abrir, filtra notas por `query.trim().toLowerCase()`, constrói a árvore com `buildVaultTree(filtered.map(n => n.path), folders)`, carrega nota via `vaultRead` e salva via `vaultWrite` quando `dirty`. Incluir prévia Markdown e `api.vaultOpen(selectedPath)`. Registrar o evento no `App`, botão no `QuickActions`, comando na paleta e estilos `.vault-explorer*` usando tokens existentes. Atualizar README.

- [ ] **Step 4: Rodar testes e suíte**

Run: `npx vitest run tests/vault-explorer-ui.test.ts tests/command-palette.test.ts && npm test && npm run typecheck`
Expected: todos PASS.

- [ ] **Step 5: Commitar**

```bash
git add src/renderer/src/canvas/VaultExplorerDialog.tsx src/renderer/src/App.tsx src/renderer/src/canvas/QuickActions.tsx src/renderer/src/canvas/commands.ts src/renderer/src/styles.css README.md tests/vault-explorer-ui.test.ts tests/command-palette.test.ts
git commit -m "feat: explorador da vault com edicao"
```

### Task 4: verificação final

- [ ] **Step 1: Rodar verificação completa**

Run: `npm run typecheck && npm test && npm run build:dir && npm run build`
Expected: exits 0 e `git status --short` vazio.
