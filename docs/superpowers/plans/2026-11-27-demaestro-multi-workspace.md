# Demaestro — Múltiplos workspaces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir criar e alternar vários workspaces em Configurações e escolher qual abre ao iniciar e quais nós são ativados.

**Architecture:** `src/shared/workspaces.ts`.normaliza um registro `{ activeId, workspaces }` fora do `Workspace` v2. O main persiste esse registro em `workspaces.json` e faz `workspace:load(id?)` / `workspace:save(ws)` endereçarem o workspace pelo id. O renderer expõe o registro via `api.workspacesLoad/workspacesSave`, Mostra o gerenciador em `SettingsDialog` e aplica `startupNodeIds` ao criar PTYs.

**Tech Stack:** Electron, React 19, TypeScript, Zustand, CSS puro, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-demaestro-multi-workspace-design.md`

## Global Constraints

- Sem novas dependências; ícones SVG inline existentes; UI em português.
- `Workspace` continua `schemaVersion: 2`; nada muda em `nodes`/`connections`/`viewport`.
- Toolbar principal permanece com exatamente 8 botões.
- Não mexer em PTY, CLI, vault, paleta, camadas, bus, portais ou atalhos existentes.
- Persistência atômica com `.tmp` + rename; apenas commits locais, sem push/merge/redeploy.
- Aceite: `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build` limpos e `git status --short` vazio.

## Review Focus

- Primeira execução com `workspace.json` antigo e sem registro: deve migrar sem perder nós. Teste: `tests/workspaces-registry.test.ts`.
- Workspace ativo trocado: o canvas carrega o novo e o autosave não sobrescreve o antigo. Testes: `tests/workspaces-registry.test.ts` + `tests/workspace-ui.test.ts`.
- Excluir o último workspace: nunca deixa o app sem canvas. Teste: `tests/workspaces-registry.test.ts`.
- `startupWorkspaceId` apagando ou inválido: cai para o último ativo. Teste: `tests/workspaces-registry.test.ts`.
- Terminal fora de `startupNodeIds`: continua visível, mas não cria PTY até **Iniciar terminal**. Teste: `tests/terminal-startup.test.ts`.

## File Structure

- `src/shared/types.ts` — `AppSettings.startupWorkspaceId`.
- `src/shared/workspaces.ts` — tipo `WorkspaceRegistry`, normalização e operações puras.
- `src/main/workspaces.ts` — leitura/escrita atômica de `workspaces.json` e migração de `workspace.json`.
- `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/api.ts` — novos canais e métodos.
- `src/renderer/src/store.ts` — `startupNodeIds` em memória.
- `src/renderer/src/canvas/SettingsDialog.tsx` — gerenciador de workspaces.
- `src/renderer/src/canvas/TerminalNode.tsx` — respeita `startupNodeIds`.
- `src/renderer/src/App.tsx` — inicialização e evento `demaestro:activate-workspace`.
- `src/renderer/src/styles.css` — estilos da lista.
- `README.md` — documentação.
- `tests/workspaces-registry.test.ts`, `tests/workspace-ui.test.ts`, `tests/terminal-startup.test.ts`.

---

### Task 1: Registro puro de workspaces

**Files:**
- Modify: `src/shared/types.ts`
- Create: `src/shared/workspaces.ts`
- Test: `tests/workspaces-registry.test.ts`

**Interfaces:**
- Consumes: `Workspace`, `createEmptyWorkspace`, `cryptoRandomId`, `migrateWorkspace`.
- Produces: `WorkspaceRecord = { workspace: Workspace; openOnStart: boolean; startupNodeIds: string[] }`; `WorkspaceRegistry = { schemaVersion: 1; activeId: string; workspaces: WorkspaceRecord[] }`; `createWorkspaceRegistry(fallback: Workspace | null): WorkspaceRegistry`; `normalizeWorkspaceRegistry(raw: unknown, fallback: Workspace | null): WorkspaceRegistry`; `renameWorkspace(registry, id, name): WorkspaceRegistry`; `duplicateWorkspace(registry, id): WorkspaceRegistry`; `removeWorkspace(registry, id): WorkspaceRegistry`; `setWorkspaceOpenOnStart(registry, id, open): WorkspaceRegistry`; `toggleStartupNode(registry, id, nodeId): WorkspaceRegistry`; `resolveStartupWorkspaceId(registry, preferredId): string`.

- [ ] **Step 1: Escrever teste RED**

```ts
const ws = createEmptyWorkspace('Principal')
const reg = createWorkspaceRegistry(ws)
expect(reg.workspaces).toHaveLength(1)
expect(reg.activeId).toBe(ws.id)
expect(reg.workspaces[0].openOnStart).toBe(true)
expect(reg.workspaces[0].startupNodeIds).toEqual([])

const renamed = renameWorkspace(reg, ws.id, 'Estudo')
expect(renamed.workspaces[0].workspace.name).toBe('Estudo')
const copy = duplicateWorkspace(renamed, ws.id)
expect(copy.workspaces).toHaveLength(2)
expect(copy.workspaces[1].workspace.id).not.toBe(ws.id)
const fewer = removeWorkspace(copy, copy.workspaces[1].workspace.id)
expect(fewer.workspaces).toHaveLength(1)
expect(removeWorkspace(fewer, ws.id).workspaces).toHaveLength(1)
expect(resolveStartupWorkspaceId(copy, 'inexistente')).toBe(copy.activeId)
```

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/workspaces-registry.test.ts`
Expected: falha ao importar `src/shared/workspaces`.

- [ ] **Step 3: Implementar**

`normalizeWorkspaceRegistry` aceita só registros com `workspace` válido via `migrateWorkspace`, remove duplicatas por id, garante `activeId` existente e preenche `startupNodeIds` com ids de nós existentes. `duplicateWorkspace` troca id do workspace e dos nós, mantém `connections` com os novos ids e usa nome `${name} (cópia)`. `removeWorkspace` troca `activeId` para o primeiro restante e cria workspace vazio se o último for removido. `toggleStartupNode` alterna presença e filtra ids inexistentes.

- [ ] **Step 4: Adicionar teste de migração e preferred id**

```ts
const migrated = normalizeWorkspaceRegistry(null, ws)
expect(migrated.workspaces[0].workspace.id).toBe(ws.id)
expect(resolveStartupWorkspaceId(copy, copy.workspaces[1].workspace.id))
  .toBe(copy.workspaces[1].workspace.id)
```

- [ ] **Step 5: Rodar e confirmar GREEN**

Run: `npx vitest run tests/workspaces-registry.test.ts && npm run typecheck`

- [ ] **Step 6: Commit**

`git add src/shared/types.ts src/shared/workspaces.ts tests/workspaces-registry.test.ts && git commit -m "feat: registro puro de workspaces"`

---

### Task 2: Persistência e API do registro

**Files:**
- Create: `src/main/workspaces.ts`
- Modify: `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/api.ts`
- Test: `tests/workspace-persistence.test.ts`

**Interfaces:**
- Consumes: `WorkspaceRegistry`, `normalizeWorkspaceRegistry`, `Workspace`.
- Produces: `loadRegistry(): Promise<WorkspaceRegistry>`; `saveRegistry(registry: WorkspaceRegistry): Promise<void>`; `loadWorkspace(id?: string): Promise<Workspace>`; `saveWorkspace(ws: Workspace): Promise<void>`; bridge `workspacesLoad(): Promise<WorkspaceRegistry>` e `workspacesSave(registry: WorkspaceRegistry): Promise<void>`; `api.workspacesLoad/workspacesSave`.

- [ ] **Step 1: Escrever teste RED**

```ts
const main = source('src/main/workspaces.ts')
expect(main).toContain("'workspaces.json'")
expect(main).toContain("'workspaces.tmp'")
expect(main).toContain('workspace:load')
const bridge = source('src/preload/index.ts')
expect(bridge).toContain("'workspaces:load'")
expect(bridge).toContain("'workspaces:save'")
const api = source('src/renderer/src/api.ts')
expect(api).toContain('workspacesLoad(): Promise<WorkspaceRegistry>')
expect(api).toContain('workspacesSave(registry: WorkspaceRegistry): Promise<void>')
```

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/workspace-persistence.test.ts`
Expected: falha ao ler `src/main/workspaces.ts`.

- [ ] **Step 3: Implementar main/preload/api**

`loadRegistry` lê `workspaces.json`; se ausente, migra o `workspace.json` atual com `loadWorkspace()` legado e salva o registro. `saveWorkspace(ws)` atualiza o registro pelo `ws.id` e grava. `loadWorkspace(id?)` escolhe `id` ou `activeId`. Registrar `workspaces:load`/`workspaces:save` no `ipcMain.handle`, no `contextBridge` e na interface `Bridge`.

- [ ] **Step 4: Rodar e confirmar GREEN**

Run: `npx vitest run tests/workspace-persistence.test.ts && npm run typecheck`

- [ ] **Step 5: Commit**

`git add src/main/workspaces.ts src/main/index.ts src/preload/index.ts src/renderer/src/api.ts tests/workspace-persistence.test.ts && git commit -m "feat: persistir registro de workspaces"`

---

### Task 3: Gerenciador em Configurações

**Files:**
- Modify: `src/renderer/src/canvas/SettingsDialog.tsx`, `src/renderer/src/styles.css`
- Test: `tests/workspace-ui.test.ts`

**Interfaces:**
- Consumes: `api.workspacesLoad/workspacesSave`, funções puras da Task 1, `AppSettings.startupWorkspaceId`.
- Produces:-evento `demaestro:activate-workspace` com `detail: { id: string }`; ids `settings-workspaces`, `workspace-list`, `workspace-new`, `workspace-rename`, `workspace-duplicate`, `workspace-delete`, `workspace-activate`, `workspace-startup-list`, `workspace-startup-id`.

- [ ] **Step 1: Escrever teste RED**

```ts
const html = renderToStaticMarkup(createElement(SettingsDialog, { open: true, onClose: () => {} }))
expect(html).toContain('id="settings-workspaces"')
expect(html).toContain('id="workspace-list"')
expect(html).toContain('id="workspace-new"')
expect(html).toContain('id="workspace-activate"')
expect(html).toContain('O que abrir neste workspace')
const code = source('canvas/SettingsDialog.tsx')
expect(code).toContain('api.workspacesLoad()')
expect(code).toContain('api.workspacesSave(')
expect(code).toContain("'demaestro:activate-workspace'")
expect(code).toContain('toggleStartupNode(')
```

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/workspace-ui.test.ts`
Expected: falha nos ids e strings.

- [ ] **Step 3: Implementar a seção**

Adicionar seção **Workspaces** depois de Obsidian, com lista de registros (nome, número de nós, badge “Ativo”), botões New/Rename/Duplicate/Delete/Activate e select `workspace-startup-id` ligado a `settings.startupWorkspaceId`. Abaixo, “O que abrir neste workspace” com um checkbox por nó do workspace ativo ligado a `toggleStartupNode`. Toda mudança chama `api.workspacesSave` e atualiza estado local; `workspace-activate` salva e despacha o evento.

- [ ] **Step 4: CSS**

Em `styles.css`, `.workspace-list`, `.workspace-item`, `.workspace-item.active`, `.workspace-node-list` com rolagem, botões compactos e contraste consistente com `.settings-section`.

- [ ] **Step 5: Rodar e confirmar GREEN**

Run: `npx vitest run tests/workspace-ui.test.ts tests/settings.test.ts && npm run typecheck`

- [ ] **Step 6: Commit**

`git add src/renderer/src/canvas/SettingsDialog.tsx src/renderer/src/styles.css tests/workspace-ui.test.ts && git commit -m "feat: gerenciador de workspaces nas configurações"`

---

### Task 4: Abertura seletiva e ativação no canvas

**Files:**
- Modify: `src/renderer/src/store.ts`, `src/renderer/src/canvas/TerminalNode.tsx`, `src/renderer/src/App.tsx`
- Test: `tests/terminal-startup.test.ts`

**Interfaces:**
- Consumes: `api.workspacesLoad`, `resolveStartupWorkspaceId`, evento `demaestro:activate-workspace`.
- Produces: `useWorkspace.startupNodeIds: string[]`, `setStartupNodeIds(ids: string[])`; terminal mostra **Iniciar terminal** quando não marcado.

- [ ] **Step 1: Escrever teste RED**

```ts
const code = source('canvas/TerminalNode.tsx')
expect(code).toContain('startupNodeIds')
expect(code).toContain('Iniciar terminal')
expect(code).toContain('api.ptyCreate(')
const store = source('store.ts')
expect(store).toContain('setStartupNodeIds')
const app = source('App.tsx')
expect(app).toContain('demaestro:activate-workspace')
expect(app).toContain('resolveStartupWorkspaceId(')
```

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/terminal-startup.test.ts`
Expected: falha nas asserções.

- [ ] **Step 3: Implementar**

No store, manter `startupNodeIds` fora do workspace persistido. Em `App`, ao carregar, buscar registro + settings, resolver `startupWorkspaceId`, chamar `api.loadWorkspace(id)` e preencher `startupNodeIds` do registro escolhido. No evento `demaestro:activate-workspace`, carregar o workspace do id e substituir o estado. Em `TerminalNode`, só chamar `api.ptyCreate` se `startupNodeIds.includes(n.id)`; caso contrário renderizar botão **Iniciar terminal** que marca o id localmente e cria o PTY. Manter limpeza (`ptyKill`) apenas para terminais iniciados.

- [ ] **Step 4: Rodar e confirmar GREEN**

Run: `npx vitest run tests/terminal-startup.test.ts tests/workspace-ui.test.ts tests/toolbar-parity.test.ts && npm run typecheck && npm test`

- [ ] **Step 5: Commit**

`git add src/renderer/src/store.ts src/renderer/src/canvas/TerminalNode.tsx src/renderer/src/App.tsx tests/terminal-startup.test.ts && git commit -m "feat: abrir workspace e terminais configurados"`

---

### Task 5: Documentação e verificação final

**Files:**
- Modify: `README.md`
- Modify: `.superpowers/sdd/2026-11-27-demaestro-multi-workspace/progress.md`

- [ ] **Step 1: Documentar**

Na seção de Arquitetura, explicar `workspaces.json`, o seletor de startup e o checkbox por nó; atualizar a frase do `workspace.json`.

- [ ] **Step 2: Commit**

`git add README.md && git commit -m "docs: múltiplos workspaces"`

- [ ] **Step 3: Verificação completa**

```powershell
$log = 'C:\Users\keila\AppData\Local\Temp\opencode\demaestro-multi-workspace-final.log'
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

Expected: quatro `*_EXIT=0`, testes verdes, nenhum padrão de erro, `git status --short` vazio. Registrar no ledger, sem push.
