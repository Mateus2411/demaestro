# Demaestro — Editor de Nota do Vault Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar a nota do vault num editor de três colunas (pastas, Markdown com destino visível, chat com IA) e fazer “Editar selecionado”/duplo clique abrirem esse editor.

**Architecture:** `buildVaultTree` deriva a árvore de `api.vaultList()` em `shared/obsidian.ts`. `VaultComposeDialog` vira o editor completo e mantém o evento `demaestro:open-vault-compose`; `App` também trata `demaestro:open-note-editor` com `detail.id`. `NoteNode` continua responsável pela sincronização automática do `.md`, mas delega a edição ao editor.

**Tech Stack:** Electron, React 19, TypeScript, Zustand, CSS puro, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-26-demaestro-vault-note-workspace-design.md`

## Global Constraints

- Sem novas dependências; ícones SVG inline existentes; UI em português.
- Toolbar principal continua com exatamente 8 botões (`tests/toolbar-parity.test.ts`).
- Não mudar `schemaVersion: 2`, atalhos existentes, PTY, CLI, portais, bus ou regras de `isSafeVaultPath`.
- `demaestro:open-vault-compose` continua funcionando; `demaestro:edit-node` continua sendo o evento do botão “Editar selecionado”.
- Apenas commits locais; sem push, merge ou redeploy.
- Aceite: `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build` limpos e `git status --short` vazio.

## Review Focus

- Caminho inseguro (`../`, absoluto, `.obsidian/`) nunca é oferecido pela árvore nem aceito no save. Teste: `tests/vault-tree.test.ts` + `tests/vault-compose-ui.test.ts`.
- Nota do vault aberta pelo editor carrega o conteúdo certo e mantém o mesmo `vaultPath` ao salvar. Teste: `tests/vault-compose-ui.test.ts` (build do destino e chamada de `updateNode`).
- Nota comum sem `vaultPath` pode ganhar vínculo ao escolher pasta na árvore e salvar. Teste: `tests/vault-compose-ui.test.ts`.
- Chat com IA usa o rascunho e a árvore como contexto e aplica a resposta sem publicar no bus. Teste: `tests/vault-compose-ui.test.ts`.
- Sem vault conectado, salvar é bloqueado e o aviso aponta para Configurações. Teste: `tests/vault-compose-ui.test.ts`.

## File Structure

- `src/shared/obsidian.ts` — função pura `buildVaultTree`.
- `src/renderer/src/canvas/VaultComposeDialog.tsx` — editor de três colunas, substitui o diálogo antigo.
- `src/renderer/src/canvas/NoteNode.tsx` — abre o editor no lugar do `<textarea>`.
- `src/renderer/src/App.tsx` — evento `demaestro:open-note-editor` e `nodeId` do editor.
- `src/renderer/src/styles.css` — layout do editor, árvore e chat.
- `README.md` — documentação do novo fluxo.
- `tests/vault-tree.test.ts`, `tests/vault-compose-ui.test.ts`, `tests/edit-intents.test.ts` — testes.

---

### Task 1: Árvore do vault

**Files:**
- Modify: `src/shared/obsidian.ts`
- Test: `tests/vault-tree.test.ts`

**Interfaces:**
- Consumes: `isSafeVaultPath`, `titleFromVaultPath` (`src/shared/obsidian.ts`).
- Produces: `VaultTreeNode = { path: string; name: string; folders: VaultTreeNode[]; notes: { path: string; title: string }[] }`; `buildVaultTree(paths: string[]): VaultTreeNode`.

- [ ] **Step 1: Escrever teste RED**

```ts
const tree = buildVaultTree(['Projetos/Alpha.md', 'Projetos/Sub/Beta.md', 'Raiz.md', '../ruim.md'])
expect(tree.path).toBe('')
expect(tree.folders.map((f) => f.name)).toEqual(['Projetos'])
expect(tree.folders[0].folders[0].path).toBe('Projetos/Sub')
expect(tree.folders[0].notes.map((n) => n.title)).toEqual(['Alpha'])
expect(tree.notes.map((n) => n.path)).toEqual(['Raiz.md'])
expect(JSON.stringify(tree)).not.toContain('../ruim.md')
```

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/vault-tree.test.ts`
Expected: falha ao importar `buildVaultTree`.

- [ ] **Step 3: Implementar**

Agrupar apenas caminhos aprovados por `isSafeVaultPath`; criar nós de pasta intermediários, ordenar pastas e notas por `localeCompare` e devolver a raiz com `path: ''` e `name: 'vault'`.

- [ ] **Step 4: Rodar e confirmar GREEN**

Run: `npx vitest run tests/vault-tree.test.ts && npm test`

- [ ] **Step 5: Commit**

`git add src/shared/obsidian.ts tests/vault-tree.test.ts && git commit -m "feat: árvore de pastas do vault"`

---

### Task 2: Editor de três colunas

**Files:**
- Modify: `src/renderer/src/canvas/VaultComposeDialog.tsx`
- Modify: `src/renderer/src/styles.css`
- Modify: `tests/vault-compose-ui.test.ts`

**Interfaces:**
- Consumes: `buildVaultTree` (Task 1), `api.vaultStatus/vaultList/vaultRead/vaultWrite/ask`, `isSafeVaultPath`, `vaultNotePath`, `titleFromVaultPath`, `useWorkspace`, `createCanvasNode`.
- Produces: `VaultComposeDialog({ open: boolean; nodeId?: string | null; onClose(): void })`; ids `vault-compose-folder` (árvore), `vault-compose-title`, `vault-compose-content`, `vault-note-path`, `vault-chat-log`, `vault-chat-input`, `vault-chat-send`, `vault-compose-response`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/vault-compose-ui.test.ts`, trocar a asserção de `<select>` pela árvore e acrescentar:

```ts
const html = renderToStaticMarkup(createElement(VaultComposeDialog, { open: true, onClose: () => {} }))
expect(html).toContain('aria-label="Editor de nota no vault"')
expect(html).toContain('id="vault-note-path"')
expect(html).toContain('aria-label="Pastas do vault"')
expect(html).toContain('id="vault-chat-log"')
expect(html).toContain('id="vault-chat-input"')
expect(html).toContain('Aplicar resposta')
```

No teste de source, manter as asserções antigas de `api.vaultList()`, `api.vaultWrite(`, `api.ask(`, `Pastas do vault:`, `Posso adicionar esta nota ao vault? Está boa assim? Sugira ajustes.`, `isSafeVaultPath(relative)` e `vaultPath: relative`; acrescentar `buildVaultTree(` e `vault-note-path`.

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/vault-compose-ui.test.ts`
Expected: falha nos novos ids/aria-labels.

- [ ] **Step 3: Implementar o editor**

Substituir o diálogo por grid de três colunas:

- Esquerda: `buildVaultTree` sobre `api.vaultList()`; pastas com expandir/contrair, arquivos clicáveis que chamam `api.vaultRead` e carregam o rascunho; `id="vault-compose-folder"` no contêiner da árvore.
- Centro: input de título, `<textarea id="vault-compose-content">`, preview via `MarkdownPreview`, e `<code id="vault-note-path">` mostrando `status.path + '/' + relative`.
- Direita: seletor de agente, `id="vault-chat-log"` com mensagens, sugestões, `id="vault-chat-input"`, botão `id="vault-chat-send"`, e **Aplicar resposta** que copia a última resposta para o conteúdo. O prompt montado com `Pastas do vault:` e a frase de revisão existente inclui o rascunho atual e o pedido do usuário.
- `nodeId` carrega nota existente do store; salvar usa `api.vaultWrite` e `updateNode(id, { title, content, vaultPath: relative })`, ou `createCanvasNode` quando não há `nodeId`.
- `Escape` fecha; sem vault conectado, aviso existente permanece e o botão de salvar fica desabilitado.

- [ ] **Step 4: CSS do editor**

Em `styles.css`, `.note-workspace` com `display: grid; grid-template-columns: 220px minmax(0, 1fr) 300px; width: min(1120px, calc(100vw - 48px)); height: min(720px, calc(100dvh - 48px))`; colunas com rolagem independente, destaque de pasta selecionada e mensagens de chat em bolhas. Responsivo: abaixo de 900 px, colapsar para duas colunas e depois para uma. Respeitar `prefers-reduced-motion` já existente.

- [ ] **Step 5: Rodar e confirmar GREEN**

Run: `npx vitest run tests/vault-compose-ui.test.ts tests/toolbar-parity.test.ts && npm run typecheck`

- [ ] **Step 6: Commit**

`git add src/renderer/src/canvas/VaultComposeDialog.tsx src/renderer/src/styles.css tests/vault-compose-ui.test.ts && git commit -m "feat: editor de nota do vault em três colunas"`

---

### Task 3: Editar nota abre o editor

**Files:**
- Modify: `src/renderer/src/canvas/NoteNode.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `tests/edit-intents.test.ts`

**Interfaces:**
- Consumes: `VaultComposeDialog` (Task 2) com prop `nodeId`.
- Produces: evento `demaestro:open-note-editor` com `detail: { id: string }`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/edit-intents.test.ts`, substituir a expectativa `setEditing(true)` por:

```ts
expect(code).toContain("'demaestro:open-note-editor'")
expect(code).toContain('detail: { id: note.id }')
expect(code).not.toContain('note-textarea')
```

Acrescentar teste de `App.tsx`:

```ts
const app = readFileSync(resolve(__dirname, '../src/renderer/src/App.tsx'), 'utf8')
expect(app).toContain('demaestro:open-note-editor')
expect(app).toContain('nodeId={editorNodeId}')
```

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/edit-intents.test.ts`
Expected: falha nas novas asserções.

- [ ] **Step 3: Implementar**

Em `NoteNode`, remover `editing` e o `<textarea>`; o listener `demaestro:edit-node` e o duplo clique no preview passam a despachar `demaestro:open-note-editor` com `detail: { id: note.id }` quando o nó é o selecionado. Manter os efeitos de `api.vaultRead`/`api.vaultWrite` e o aviso de erro intactos. Em `App`, adicionar `editorNodeId`, tratar `demaestro:open-note-editor` (com `detail.id`) e `demaestro:open-vault-compose` (sem id) com o mesmo handler, e passar `nodeId={editorNodeId}` ao diálogo.

- [ ] **Step 4: Rodar e confirmar GREEN**

Run: `npx vitest run tests/edit-intents.test.ts tests/obsidian-ui.test.ts tests/vault-warnings.test.ts tests/toolbar-parity.test.ts && npm run typecheck && npm test`

- [ ] **Step 5: Commit**

`git add src/renderer/src/canvas/NoteNode.tsx src/renderer/src/App.tsx tests/edit-intents.test.ts && git commit -m "feat: editar nota abre o editor do vault"`

---

### Task 4: Documentação e verificação final

**Files:**
- Modify: `README.md`
- Modify: `.superpowers/sdd/2026-11-26-demaestro-vault-note-workspace/progress.md`

- [ ] **Step 1: Documentar**

Na seção de Obsidian, descrever o editor de três colunas, o caminho de destino visível, a árvore clicável e o chat com **Aplicar resposta**; atualizar a frase sobre edição de notas para dizer que editar abre o editor, não um bloco de notas.

- [ ] **Step 2: Commit**

`git add README.md && git commit -m "docs: editor de nota do vault"`

- [ ] **Step 3: Verificação completa**

```powershell
$log = 'C:\Users\keila\AppData\Local\Temp\opencode\demaestro-vault-workspace-final.log'
& {
  npm run typecheck; "TYPECHECK_EXIT=$LASTEXITCODE"
  npm test; "TEST_EXIT=$LASTEXITCODE"
  npm run build:dir; "BUILD_DIR_EXIT=$LASTEXITCODE"
  npm run build; "BUILD_EXIT=$LASTEXITCODE"
} *>&1 | Tee-Object -FilePath $log | Out-Null
Select-String -Path $log -Pattern 'TYPECHECK_EXIT=','TEST_EXIT=','BUILD_DIR_EXIT=','BUILD_EXIT=','Test Files','Tests  '
Select-String -Path $log -Pattern 'IMPORT_IS_UNDEFINED','EPERM','ERROR','Failed'
git status --short
```

Expected: quatro `*_EXIT=0`, testes verdes, nenhum padrão de erro, `git status --short` vazio. Registrar o resultado no ledger, sem push.
