# Demaestro — Camadas, Paleta e Persistência do Vault Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ativar o ícone de Camadas como painel real, adicionar paleta `Ctrl+K` e impedir que `vaultPath` seja perdido ao recarregar o workspace.

**Architecture:** `vaultPath` é preservado na normalização do workspace. A ordenação de camadas vira uma função pura em `shared/` e uma ação da store; o painel só apresenta e dispara. A paleta reusa eventos `demaestro:*` já existentes e um helper de criação de nós, sem tocar na toolbar principal.

**Tech Stack:** Electron, React 19, TypeScript, Zustand, CSS puro, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-26-demaestro-layers-palette-design.md`

## Global Constraints

- Sem novas dependências.
- UI em português; ícones SVG inline existentes; acessibilidade com `role`, `aria-label`, foco e `Escape`.
- Toolbar principal continua com exatamente 8 botões (`tests/toolbar-parity.test.ts`).
- Não mudar `schemaVersion: 2`, atalhos existentes, PTY, CLI, portais ou regras de sandbox do vault.
- Apenas commits locais; sem push, merge ou redeploy.
- Aceite: `npm run typecheck`, `npm test`, `npm run build:dir` e `npm run build` limpos; `git status --short` vazio.

## Review Focus

- `vaultPath` ausente em workspace antigo → nota carrega sem vínculo, sem quebrar migração. Teste: `tests/workspace-vault-path.test.ts`.
- `vaultPath` relativo válido → preservado byte a byte após `migrateWorkspace`. Teste: `tests/workspace-vault-path.test.ts`.
- Todos os nós com `z = 0` ao enviar para trás → nenhum `z` negativo que esconda o nó atrás da grade. Teste: `tests/layers-panel.test.ts`.
- Id de nó inexistente em `moveLayer` → array inalterado, sem exceção. Teste: `tests/layers-panel.test.ts`.
- `Ctrl+K`/`Cmd+K` com foco em input → paleta não abre e o texto continua editável. Teste: `tests/command-palette.test.ts` + ordem do guard em `App.tsx`.

## File Structure

- `src/shared/workspace.ts` — normalização/preservação de `vaultPath`.
- `src/shared/layers.ts` — função pura de reordenação `z`.
- `src/shared/shortcuts.ts` — detecção do atalho da paleta.
- `src/renderer/src/store.ts` — ação `moveLayer`.
- `src/renderer/src/canvas/createNode.ts` — helper `addCanvasNode` compartilhado.
- `src/renderer/src/canvas/LayersPanel.tsx` — overlay ancorado no ícone de camadas.
- `src/renderer/src/canvas/ZoomControls.tsx` — ícone de camadas vira botão.
- `src/renderer/src/canvas/commands.ts` — catálogo e filtro da paleta.
- `src/renderer/src/canvas/CommandPalette.tsx` — UI da paleta.
- `src/renderer/src/App.tsx` — estado dos overlays, eventos e atalho.
- `src/renderer/src/styles.css` — estilos dos dois overlays.
- `README.md` — documentação dos novos fluxos.

---

### Task 1: Preservar `vaultPath` na migração

**Files:**
- Modify: `src/shared/workspace.ts`
- Test: `tests/workspace-vault-path.test.ts`

**Interfaces:**
- Consumes: `migrateWorkspace(raw: unknown): Workspace` (`src/shared/workspace.ts`).
- Produces: notas do tipo `note` com `vaultPath` preservado quando presente e `null` quando ausente.

- [ ] **Step 1: Escrever testes RED**

Em `tests/workspace-vault-path.test.ts`:

```ts
it('preserva vaultPath de nota vinculada', () => {
  const ws = migrateWorkspace({ schemaVersion: 2, nodes: [{ id: 'n1', type: 'note', title: 'Nota', frame: [[0, 0], [300, 200]], z: 1, content: 'oi', vaultPath: 'Projetos/Nota.md' }] })
  expect(ws.nodes[0]).toMatchObject({ type: 'note', vaultPath: 'Projetos/Nota.md' })
})

it('normaliza nota antiga sem vaultPath para null', () => {
  const ws = migrateWorkspace({ nodes: [{ id: 'n2', type: 'note', content: 'antiga' }] })
  expect((ws.nodes[0] as { vaultPath?: string | null }).vaultPath ?? null).toBeNull()
})
```

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/workspace-vault-path.test.ts`
Expected: falha no primeiro teste (`vaultPath` undefined).

- [ ] **Step 3: Implementar**

Em `normalizeNode`, ramo `type === 'note'`, incluir `vaultPath: typeof raw.vaultPath === 'string' && raw.vaultPath ? raw.vaultPath : null`.

- [ ] **Step 4: Rodar e confirmar GREEN**

Run: `npx vitest run tests/workspace-vault-path.test.ts && npm test`
Expected: ambos passam; contagem anterior de 48 arquivos sobe para 49.

- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/specs/2026-11-26-demaestro-layers-palette-design.md docs/superpowers/plans/2026-11-26-demaestro-layers-palette.md src/shared/workspace.ts tests/workspace-vault-path.test.ts
git commit -m "fix: preservar vaultPath ao recarregar workspace"
```

---

### Task 2: Painel de Camadas

**Files:**
- Create: `src/shared/layers.ts`
- Create: `src/renderer/src/canvas/LayersPanel.tsx`
- Modify: `src/renderer/src/store.ts`
- Modify: `src/renderer/src/canvas/ZoomControls.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/styles.css`
- Test: `tests/layers-panel.test.ts`

**Interfaces:**
- Consumes: `CanvasNode`, `useWorkspace`.
- Produces: `LayerDirection = 'front' | 'back'`; `moveLayer(nodes: CanvasNode[], id: string, direction: LayerDirection): CanvasNode[]`; `useWorkspace.moveLayer(id, direction)`; `LayersPanel({ open: boolean; onClose(): void })`; evento `demaestro:toggle-layers`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/layers-panel.test.ts`:

```ts
import { moveLayer } from '../src/shared/layers'
import { LayersPanel } from '../src/renderer/src/canvas/LayersPanel'
import { useWorkspace } from '../src/renderer/src/store'
import { createEmptyWorkspace } from '../src/shared/workspace'

const nodes = [
  { id: 'a', type: 'note', title: 'Nota A', frame: { x: 0, y: 0, w: 10, h: 10 }, z: 0, content: '', stack: null, mode: 'edit' },
  { id: 'b', type: 'terminal', title: 'Terminal B', frame: { x: 0, y: 0, w: 10, h: 10 }, z: 3, preset: 'shell', cwd: null, status: 'idle' }
] as any

it('move para frente e para trás sem z negativo', () => {
  expect(moveLayer(nodes, 'a', 'front').find((n) => n.id === 'a')!.z).toBe(4)
  expect(moveLayer(nodes, 'b', 'back').every((n) => n.z >= 0)).toBe(true)
  expect(moveLayer(nodes, 'b', 'back').find((n) => n.id === 'b')!.z).toBe(0)
})

it('ignora id inexistente', () => {
  expect(moveLayer(nodes, 'nope', 'front')).toBe(nodes)
})

it('renderiza a lista e as ações', () => {
  useWorkspace.setState({ workspace: { ...createEmptyWorkspace(), nodes }, selectedId: 'a' })
  const html = renderToStaticMarkup(createElement(LayersPanel, { open: true, onClose: () => {} }))
  expect(html).toContain('aria-label="Camadas"')
  expect(html).toContain('Nota A')
  expect(html).toContain('Terminal B')
  expect(html).toContain('Trazer para frente')
  expect(html).toContain('Enviar para trás')
})
```

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/layers-panel.test.ts`
Expected: falha ao importar `../src/shared/layers`.

- [ ] **Step 3: Implementar `moveLayer` e a ação da store**

`moveLayer` retorna o mesmo array quando o id não existe. Para `front`, usa `max(0, ...z) + 1`. Para `back`, usa `min(0, ...z) - 1` e desloca todos os `z` para que o menor volte a `0`.

Em `StoreState`, adicionar `moveLayer(id: string, direction: LayerDirection): void` e implementá-la chamando `moveLayer(state.workspace.nodes, id, direction)`.

- [ ] **Step 4: Implementar UI**

`LayersPanel` ordena por `z` decrescente, marca a linha selecionada com `aria-current="true"`, chama `select(id)` ao clicar na linha e `moveLayer(id, direction)` nos dois botões; `Escape` chama `onClose`. Em `ZoomControls`, trocar o `<span className="dock-layers" aria-hidden>` por `<button className="dock-icon" aria-label="Mostrar ou ocultar camadas" aria-pressed={layersOpen}>` com props `layersOpen` e `onToggleLayers`. Em `App`, adicionar `layersOpen`, ouvir `demaestro:toggle-layers`, passar as props e montar `<LayersPanel>`. CSS: `.layers-panel` ancorado acima da dock, largura 260px, lista com hover/foco visíveis e animação `rise-in`; respeitar `prefers-reduced-motion`.

- [ ] **Step 5: Rodar e confirmar GREEN**

Run: `npx vitest run tests/layers-panel.test.ts tests/toolbar-parity.test.ts && npm run typecheck`
Expected: testes verdes, toolbar ainda com 8 botões, typecheck limpo.

- [ ] **Step 6: Commit**

```bash
git add src/shared/layers.ts src/renderer/src/canvas/LayersPanel.tsx src/renderer/src/store.ts src/renderer/src/canvas/ZoomControls.tsx src/renderer/src/App.tsx src/renderer/src/styles.css tests/layers-panel.test.ts
git commit -m "feat: painel de camadas no canvas"
```

---

### Task 3: Paleta de comandos `Ctrl+K`

**Files:**
- Modify: `src/shared/shortcuts.ts`
- Create: `src/renderer/src/canvas/commands.ts`
- Create: `src/renderer/src/canvas/CommandPalette.tsx`
- Modify: `src/renderer/src/canvas/createNode.ts`
- Modify: `src/renderer/src/canvas/Toolbar.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/styles.css`
- Test: `tests/command-palette.test.ts`

**Interfaces:**
- Consumes: `addCanvasNode(type, opts)` (Task 3), eventos `demaestro:open-settings`, `demaestro:open-vault-compose`, `demaestro:open-preset-chat`, `demaestro:toggle-layers`, `demaestro:toggle-minimap`, `demaestro:create-terminal`, `demaestro:create-note`.
- Produces: `isCommandPaletteShortcut(event)`; `filterCommands(query: string): Command[]`; `CommandPalette({ open: boolean; onClose(): void })`; `addCanvasNode(type: NodeType, opts?: CreateNodeOptions): CanvasNode`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/command-palette.test.ts`:

```ts
it('filtra comandos por nome sem diferenciar caixa', () => {
  expect(filterCommands('VAU').map((c) => c.id)).toEqual(['vault-compose'])
})

it('detecta Ctrl+K e Cmd+K', () => {
  expect(isCommandPaletteShortcut({ ctrlKey: true, key: 'k' })).toBe(true)
  expect(isCommandPaletteShortcut({ metaKey: true, key: 'K' })).toBe(true)
  expect(isCommandPaletteShortcut({ key: 'k' })).toBe(false)
})

it('renderiza campo, lista e atalhos', () => {
  const html = renderToStaticMarkup(createElement(CommandPalette, { open: true, onClose: () => {} }))
  expect(html).toContain('id="command-palette-input"')
  expect(html).toContain('aria-label="Paleta de comandos"')
  expect(html).toContain('Nota no vault')
  expect(html).toContain('Ctrl+K')
})

it('abre a paleta depois do guard de campos de texto', () => {
  const app = readFileSync(resolve(__dirname, '../src/renderer/src/App.tsx'), 'utf8')
  expect(app.indexOf('isCommandPaletteShortcut(event)'))
    .toBeGreaterThan(app.indexOf("['INPUT', 'TEXTAREA', 'SELECT', 'WEBVIEW'].includes"))
})
```

- [ ] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/command-palette.test.ts`
Expected: falha ao importar `../src/renderer/src/canvas/commands`.

- [ ] **Step 3: Implementar catálogo, filtro e atalho**

`COMMANDS` contém exatamente sete entradas com `id`/`label`/`hint`: `new-terminal`, `new-note`, `vault-compose`, `preset-chat`, `layers`, `minimap`, `settings`. `filterCommands` compara `label + hint` em minúsculas. `isCommandPaletteShortcut` exige `ctrlKey || metaKey` e `key.toLowerCase() === 'k'`.

- [ ] **Step 4: Implementar UI e integração**

`CommandPalette` usa `filterCommands`, mantém `query` e `active` locais, foca o input ao abrir, navega com `ArrowUp`/`ArrowDown`, executa com `Enter` disparando o evento do comando e fecha com `Escape`. Em `createNode.ts`, extrair `addCanvasNode(type, opts)` que usa `useWorkspace.getState()`, `createCanvasNode`, `addNode` e `select`. Refatorar `Toolbar.tsx` para usar esse helper e `App.tsx` para usá-lo nos eventos `demaestro:create-terminal`/`demaestro:create-note`. No `onKeyDown` de `App`, após o guard de inputs, tratar `isCommandPaletteShortcut` abrindo/fechando a paleta; `demaestro:toggle-minimap` passa a ser manipulado por evento. CSS: `.command-palette` centralizado no topo, lista com item ativo em `--accent`, `max-height` com scroll e `prefers-reduced-motion`.

- [ ] **Step 5: Rodar e confirmar GREEN**

Run: `npx vitest run tests/command-palette.test.ts tests/toolbar-parity.test.ts && npm run typecheck && npm test`
Expected: todos verdes; toolbar permanece com 8 botões.

- [ ] **Step 6: Commit**

```bash
git add src/shared/shortcuts.ts src/renderer/src/canvas/commands.ts src/renderer/src/canvas/CommandPalette.tsx src/renderer/src/canvas/createNode.ts src/renderer/src/canvas/Toolbar.tsx src/renderer/src/App.tsx src/renderer/src/styles.css tests/command-palette.test.ts
git commit -m "feat: paleta de comandos Ctrl+K"
```

---

### Task 4: Documentação e verificação final

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: comportamento das Tasks 1–3.
- Produces: documentação dos novos fluxos; log final de verificação.

- [ ] **Step 1: Documentar**

Em `README.md`, adicione: (a) painel **Camadas** no ícone da dock, com seleção/trazer frente/enviar trás; (b) paleta `Ctrl+K`/`Cmd+K` com os sete comandos; (c) nota: notas do vault mantêm o vínculo `.md` após reiniciar.

- [ ] **Step 2: Commit**

```bash
git add README.md
git commit -m "docs: camadas, paleta e persistência do vault"
```

- [ ] **Step 3: Verificação completa com log**

Run:

```powershell
$log = 'C:\Users\keila\AppData\Local\Temp\opencode\demaestro-layers-final.log'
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

Expected: quatro `*_EXIT=0`, testes verdes, nenhum padrão de erro, `git status --short` vazio.

- [ ] **Step 4: Encerrar**

Registrar o resultado no ledger `.superpowers/sdd/<workspace>/progress.md`, com HEAD final e a limitação da revisão externa gratuita se ela continuar indisponível. Não fazer push.
