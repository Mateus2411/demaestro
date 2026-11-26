# Nomes papéis para janelas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir renomear nós do canvas por F2, pela barra de contexto e pelo CLI (`omaestri rename`), com nomes de papel como Orquestrador/Searcher.

**Architecture:** `src/shared/nodeNames.ts` concentra normalização, sugestões e resolução de alvo; `src/renderer/src/cliHandlers/nodes.ts` aplica a mutação no store via IPC; `CliBridge` valida e publica o comando `rename`; `cli/omaestri.mjs` faz o parsing/saída. `title` continua sendo a única fonte de nome.

**Tech Stack:** TypeScript, React 19, Zustand, Electron IPC, Vitest, Node ESM CLI.

**Spec:** `docs/superpowers/specs/2026-11-26-demaestro-node-names-design.md`

## Global Constraints

- Sem novas dependências; CSS puro; ícones SVG inline existentes.
- UI em português; mensagens de erro em português.
- A toolbar principal deve continuar com exatamente 8 botões (`tests/toolbar-parity.test.ts`).
- Preservar `demaestro:rename-node` e o duplo clique no título.
- Aceite: `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build` sem `IMPORT_IS_UNDEFINED`; `git status --short` limpo; somente commits locais.

## Review Focus

- Nome vazio/só espaços: não pode apagar o título atual — teste em `tests/nodeNames.test.ts` e `tests/cliBridge.test.ts`.
- Nome com mais de 80 caracteres ou quebras de linha: truncado/limpo sem quebrar o estado — teste em `tests/nodeNames.test.ts`.
- Alvo ambíguo (dois nós com mesmo prefixo): erro em vez de renomear o primeiro — teste em `tests/nodeNames.test.ts`.
- `@me` chamado fora de um terminal (`terminalId` vazio): erro claro em vez de mutar nó aleatório — teste em `tests/cliBridge.test.ts`.
- Campo de texto com foco: F2 não deve sequestrar a digitação — teste em `tests/shortcuts.test.ts`.

---

### Task 1: Nomeação compartilhada

**Files:**
- Create: `src/shared/nodeNames.ts`
- Test: `tests/nodeNames.test.ts`
- Modify: `src/shared/shortcuts.ts`, `tests/shortcuts.test.ts`

**Interfaces:**
- Produces: `normalizeNodeTitle(input: unknown): string`, `NODE_NAME_SUGGESTIONS: readonly string[]`, `resolveNodeTarget<T extends {id:string;title:string}>(nodes: T[], target: string): { node?: T; error?: string }`, `isRenameShortcut(event: {key?:string}): boolean`.

- [ ] **Step 1: Write failing tests** for normalize (trim/collapse/control chars/80), suggestions containing `Orquestrador` and `Searcher`, resolve (id, exact name, case-insensitive, prefix, ambiguous, not found), and F2 shortcut (true only for `F2`).
- [ ] **Step 2: Run `npx vitest run tests/nodeNames.test.ts tests/shortcuts.test.ts`** — expected FAIL (missing exports).
- [ ] **Step 3: Implement `src/shared/nodeNames.ts` and `isRenameShortcut`** using pure functions; resolve errors in Portuguese (`nó ambíguo:`, `nó não encontrado:`).
- [ ] **Step 4: Run the same tests** — expected PASS.
- [ ] **Step 5: Commit** `feat: shared de nomes e atalho de renomeacao`.

### Task 2: Renomeação pelo CLI

**Files:**
- Create: `src/renderer/src/cliHandlers/nodes.ts`
- Modify: `src/main/cliBridge.ts`, `cli/omaestri.mjs`, `src/renderer/src/App.tsx`
- Test: `tests/cliBridge.test.ts`, `tests/cli.test.ts`, `tests/nodesHandler.test.ts`

**Interfaces:**
- Consumes: Task 1 exports.
- Produces: `handleNode(action: string, payload: any, ctx: {store: StoreState; sourceTerminalId: string}): Promise<any>`; CliBridge case `rename`; CLI `args = { target?, name }`.

- [ ] **Step 1: Write failing tests** for CLI parsing (two positionals, one positional = self, `--target/--title`, `--name`), CliBridge (`rename` resolves and forwards `node` action, `@me` uses `req.terminalId`, missing name error, caller vazio com `@me` gives error, renderer error becomes `ok:false`), and `handleNode` (renames matching node, rejects empty name, duplicate title preserved).
- [ ] **Step 2: Run `npx vitest run tests/cli.test.ts tests/cliBridge.test.ts tests/nodesHandler.test.ts`** — expected FAIL.
- [ ] **Step 3: Implement `handleNode`** with `normalizeNodeTitle` + `resolveNodeTarget`, returning `{id,type,title,previousTitle}`; wire `action === 'node'` in `App.tsx`.
- [ ] **Step 4: Implement CliBridge `case 'rename'`** resolving through `list`, mapping `@me`, calling `askRenderer('node', ...)`, converting thrown errors to `{ok:false,error}`.
- [ ] **Step 5: Implement CLI parsing and `printResult`** (`Renomeado: <anterior> -> <novo>`).
- [ ] **Step 6: Run the targeted tests and typecheck** — expected PASS.
- [ ] **Step 7: Commit** `feat: comando rename para janelas`.

### Task 3: Interface de renomeação

**Files:**
- Modify: `src/renderer/src/App.tsx`, `src/renderer/src/canvas/ContextToolbar.tsx`, `src/renderer/src/canvas/NodeShell.tsx`
- Test: `tests/node-rename-ui.test.ts`

**Interfaces:**
- Consumes: `isRenameShortcut`, `NODE_NAME_SUGGESTIONS`.

- [ ] **Step 1: Write failing tests** checking App source for F2 dispatch guarded by non-text target and datalist markup; ContextToolbar has a `Renomear selecionado (F2)` button dispatching `demaestro:rename-node`; NodeShell input uses `list="demaestro-node-names"` and `maxLength={80}`.
- [ ] **Step 2: Run `npx vitest run tests/node-rename-ui.test.ts tests/toolbar-parity.test.ts`** — expected FAIL for the new assertions.
- [ ] **Step 3: Implement the UI changes** keeping the main toolbar byte-for-byte in button order.
- [ ] **Step 4: Run the same tests** — expected PASS.
- [ ] **Step 5: Commit** `feat: F2 e botao de renomear na barra de contexto`.

### Task 4: Documentação e verificação final

**Files:**
- Modify: `README.md`, `.superpowers/sdd/2026-11-26-demaestro-page-control/progress.md`

- [ ] **Step 1: Documentar** `omaestri rename`, `@me`, F2 e o botão; notar que o novo nome passa a valer para `ask/send/interrupt`.
- [ ] **Step 2: Rodar `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build`** e conferir log sem `IMPORT_IS_UNDEFINED`/`ERROR`/`Failed`.
- [ ] **Step 3: Confirmar `git status --short` limpo** e atualizar o ledger com commits e contagem de testes.
- [ ] **Step 4: Commit** `docs: rename de janelas` (ledger é ignorado pelo Git).
