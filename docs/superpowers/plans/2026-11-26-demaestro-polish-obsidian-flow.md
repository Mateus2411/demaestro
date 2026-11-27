# Polimento do fluxo Obsidian Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tornar o estado do vault evidente, criar notas no vault direto do canvas com pastas pré-carregadas e revisão por agente, melhorar o preview Markdown e adicionar chat de preset.

**Architecture:** Avisos são componentes locais com `role="alert"`; o composer e o chat são diálogos do renderer abertos por um dock flutuante, usando a ponte `api.vault*` existente. Para conversar com um agente sem CLI externa, o renderer chama um novo IPC `app:ask` que reusa `CliBridge.askFromApp` (PTY + `waitForIdle`). O preview Markdown passa a ser um componente isolado e testável.

**Tech Stack:** Electron, React, TypeScript, CSS puro, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-26-demaestro-polish-obsidian-flow-design.md`

## Global Constraints

- Sem novas dependências.
- UI em português; ícones SVG inline existentes.
- Toolbar principal continua com exatamente 8 botões.
- Vault é diretório `.md`; nunca criar a pasta do vault automaticamente.
- Caminhos de nota são relativos e validados por `isSafeVaultPath`.
- Commits apenas locais; sem push.

## Review Focus

- Vault não escolhido: usuário deve ver aviso claro na Configurações, no composer, na nota vinculada e no CLI — Test: Task 1 `tests/vault-warnings.test.ts`.
- Caminho de nota vindo de pasta selecionada + título: precisa virar `.md` seguro e ficar dentro do vault — Test: Task 4 `tests/vault-compose-ui.test.ts`.
- Prompt enviado ao agente pelo app: precisa resolver o terminal, esperar o idle e devolver texto limpo sem eco — Test: Task 2 `tests/app-ask.test.ts`.
- Markdown do vault com títulos, listas, citação e bloco de código: precisa renderizar hierarquia sem HTML arbitrário — Test: Task 3 `tests/markdown-preview.test.ts`.
- Chat/suggestões com nenhum terminal aberto: precisa orientar o usuário sem travar — Test: Task 4 `tests/preset-chat-ui.test.ts`.

---

### Task 1: Avisos visíveis de vault

**Files:**
- Modify: `src/renderer/src/canvas/SettingsDialog.tsx`
- Modify: `src/renderer/src/canvas/NoteNode.tsx`
- Modify: `src/main/obsidian.ts`
- Modify: `src/renderer/src/styles.css`
- Test: `tests/vault-warnings.test.ts`, `tests/settings-dialog.test.ts`

**Interfaces:**
- Consumes: `api.vaultStatus()` (`VaultStatus`), `settings.obsidianVaultPath`, `note.vaultPath`, `api.vaultRead/vaultWrite`.
- Produces: `window` event `demaestro:open-settings`; textos `Nenhum vault selecionado`, `Vault não conectado`, `Pasta Markdown comum`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/vault-warnings.test.ts`, com leitura de arquivo e `renderToStaticMarkup`, verificar:
```ts
expect(settingsSource).toContain('Nenhum vault selecionado')
expect(settingsSource).toContain('role="alert"')
expect(settingsSource).toContain('Pasta Markdown comum')
expect(noteSource).toContain('Vault não conectado')
expect(noteSource).toContain('demaestro:open-settings')
expect(obsidianSource).toContain('Nenhum vault selecionado')
expect(css).toContain('.vault-callout')
```
Em `tests/settings-dialog.test.ts`, incluir `'Nenhum vault selecionado'` na lista de textos esperados do markup renderizado (com settings padrão).

- [ ] **Step 2: Rodar os testes e confirmar RED**

Run: `npx vitest run tests/vault-warnings.test.ts tests/settings-dialog.test.ts`
Expected: FAIL com "expected ... to contain 'Nenhum vault selecionado'".

- [ ] **Step 3: Implementar os avisos**

Em `SettingsDialog`, calcular `const vaultMissing = !settings.obsidianVaultPath || (vaultStatus !== null && !vaultStatus.connected)` e renderizar, antes da seção Obsidian, `<div className="vault-callout" role="alert">` com o texto `Nenhum vault selecionado. Escolha uma pasta em Configurações → Obsidian.` quando `vaultMissing`. Quando conectado sem `.obsidian`, mostrar `<div className="vault-callout vault-callout-info">` com `Pasta Markdown comum conectada (sem .obsidian).`. Em `NoteNode`, adicionar estado `syncError: string | null`, preenchido nos `.catch` de leitura/gravação com mensagem amigável, e renderizar `<div className="vault-node-alert" role="alert">` com prefixo `Vault não conectado` e botão `Configurar vault` que dispara `demaestro:open-settings`. Em `ObsidianVault.currentRoot()` e no check de `open()`, trocar o erro para `Nenhum vault selecionado. Use: omaestri obsidian connect "caminho"`. Adicionar CSS para `.vault-callout`, `.vault-callout-info` e `.vault-node-alert`.

- [ ] **Step 4: Rodar os testes e confirmar GREEN**

Run: `npx vitest run tests/vault-warnings.test.ts tests/settings-dialog.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/canvas/SettingsDialog.tsx src/renderer/src/canvas/NoteNode.tsx src/main/obsidian.ts src/renderer/src/styles.css tests/vault-warnings.test.ts tests/settings-dialog.test.ts
git commit -m "feat: avisos visíveis de vault não conectado"
```

### Task 2: Ponte app → agente (`api.ask`)

**Files:**
- Modify: `src/main/cliBridge.ts`
- Modify: `src/main/index.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/renderer/src/api.ts`
- Test: `tests/app-ask.test.ts`

**Interfaces:**
- Consumes: `CliBridge(pty, askRenderer, version, bus, getSettings, pageController, obsidian)`, `PtyManager.mark/waitForIdle/since/write/list`, `stripAnsi`.
- Produces: `api.ask(target: string, prompt: string, wait?: number): Promise<string>` e IPC `app:ask`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/app-ask.test.ts`, usando o padrão de mocks de `tests/cliBridge.test.ts`:
```ts
it('resolve o agente, escreve o prompt e devolve a resposta sem eco', async () => {
  const pty = makePty({
    list: vi.fn().mockReturnValue([{ id: 't1', status: 'idle' }]),
    mark: vi.fn().mockReturnValue(1),
    since: vi.fn().mockReturnValue('\x1b[32mResposta limpa\x1b[0m'),
    waitForIdle: vi.fn().mockResolvedValue('')
  })
  const askRenderer = vi.fn().mockResolvedValue({
    agents: [{ id: 't1', name: 'Codex', status: 'idle', preset: 'codex' }], notes: [], portals: []
  })
  const bridge = new CliBridge(pty as any, askRenderer, '1.0.0')
  await expect(bridge.askFromApp('Codex', 'pergunta')).resolves.toBe('Resposta limpa')
  expect(pty.write).toHaveBeenCalledWith('t1', 'pergunta\r')
  expect(pty.waitForIdle).toHaveBeenCalledWith('t1', 900)
})
it('falha com mensagem clara quando o agente não existe', async () => { ... })
```
Acrescentar checagem de código-fonte: `app:ask` presente em `src/main/index.ts`, `src/preload/index.ts` e `ask:` em `src/renderer/src/api.ts`.

- [ ] **Step 2: Rodar o teste e confirmar RED**

Run: `npx vitest run tests/app-ask.test.ts`
Expected: FAIL com "askFromApp is not a function".

- [ ] **Step 3: Implementar `askFromApp` e o IPC**

Em `CliBridge`, adicionar método público:
```ts
async askFromApp(target: string, prompt: string, wait = 900): Promise<string>
```
Reusar `resolveAgent`, `pty.mark`, `pty.write(id, prompt + '\r')`, `pty.waitForIdle(id, wait)`, `pty.since(id, mark)` e `stripAnsi`; remover eco do prompt (`startsWith` ou índice < 40) e aparar quebras iniciais; se vazio, lançar erro `terminal ocupado ou sem resposta`. Em `src/main/index.ts`, guardar a instância do bridge em variável de módulo e registrar `ipcMain.handle('app:ask', ...)` validando `target`/`prompt` como strings não vazias. Em `src/preload/index.ts`, expor `ask: (target, prompt, wait) => ipcRenderer.invoke('app:ask', target, prompt, wait)`. Em `src/renderer/src/api.ts`, adicionar `ask` à interface `Bridge` e ao objeto `api`.

- [ ] **Step 4: Rodar o teste e confirmar GREEN**

Run: `npx vitest run tests/app-ask.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/main/cliBridge.ts src/main/index.ts src/preload/index.ts src/renderer/src/api.ts tests/app-ask.test.ts
git commit -m "feat: ponte para perguntar a agentes pelo app"
```

### Task 3: Preview Markdown hierárquico

**Files:**
- Create: `src/renderer/src/canvas/MarkdownPreview.tsx`
- Modify: `src/renderer/src/canvas/NoteNode.tsx`
- Modify: `src/renderer/src/styles.css`
- Test: `tests/markdown-preview.test.ts`

**Interfaces:**
- Consumes: texto `content` de `NoteNode`.
- Produces: componente `MarkdownPreview({ content }: { content: string })`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/markdown-preview.test.ts`, renderizar com `renderToStaticMarkup`:
```ts
const html = renderToStaticMarkup(createElement(MarkdownPreview, {
  content: '# Título\n\n## Seção\n\nTexto **forte** e `código`.\n\n1. primeiro\n2. segundo\n\n> citação\n\n```js\nconst a = 1\n```\n\n---\n\n- [x] pronto\n- [ ] pendente'
}))
expect(html).toContain('<h1>')
expect(html).toContain('<h2>')
expect(html).toContain('<strong>forte</strong>')
expect(html).toContain('<ol>')
expect(html).toContain('<blockquote>')
expect(html).toContain('<pre><code')
expect(html).toContain('<hr')
expect(html).toContain('type="checkbox"')
```

- [ ] **Step 2: Rodar o teste e confirmar RED**

Run: `npx vitest run tests/markdown-preview.test.ts`
Expected: FAIL com "Failed to resolve import .../MarkdownPreview".

- [ ] **Step 3: Extrair e ampliar o preview**

Mover `renderInline` e `MarkdownPreview` de `NoteNode.tsx` para o novo arquivo. Manter `renderInline` privado e estender para itálico (`*...*` / `_..._`) e strikethrough (`~~...~~`) sem aceitar HTML. No parser de blocos, agrupar linhas consecutivas de lista ordenada, lista não ordenada/tarefas e citação; cercar blocos de código com ``` em `<pre><code>`; tratar `---` como `<hr />`; manter quebras vazias. Em `NoteNode`, importar o componente e remover as funções locais. Adicionar CSS para `.note-preview h1/h2/h3/h4`, `.note-preview blockquote`, `.note-preview pre`, `.note-preview ol`, `.note-preview hr`, `.note-tasks`, `.note-preview code`.

- [ ] **Step 4: Rodar o teste e confirmar GREEN**

Run: `npx vitest run tests/markdown-preview.test.ts tests/edit-intents.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/canvas/MarkdownPreview.tsx src/renderer/src/canvas/NoteNode.tsx src/renderer/src/styles.css tests/markdown-preview.test.ts
git commit -m "feat: preview markdown hierárquico em notas"
```

### Task 4: Composer no vault + chat de preset + dock

**Files:**
- Create: `src/renderer/src/canvas/VaultComposeDialog.tsx`
- Create: `src/renderer/src/canvas/PresetChatDialog.tsx`
- Create: `src/renderer/src/canvas/QuickActions.tsx`
- Modify: `src/renderer/src/canvas/createNode.ts`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/styles.css`
- Modify: `README.md`
- Test: `tests/vault-compose-ui.test.ts`, `tests/preset-chat-ui.test.ts`, `tests/toolbar-parity.test.ts`

**Interfaces:**
- Consumes: `api.ask`, `api.vaultStatus/vaultList/vaultWrite/vaultSearch`, `createCanvasNode`, `useWorkspace`, `vaultNotePath`, `isSafeVaultPath`, `PRESET_IDS`.
- Produces: eventos `demaestro:open-vault-compose` e `demaestro:open-preset-chat`; `CreateNodeOptions.vaultPath?: string | null`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/vault-compose-ui.test.ts`, confrontar código-fonte e markup:
```ts
expect(compose).toContain('vault-compose-folder')
expect(compose).toContain('Pedir revisão à IA')
expect(compose).toContain('Criar nota no vault')
expect(compose).toContain('api.ask(')
expect(compose).toContain('isSafeVaultPath(relative)')
expect(quick).toContain('Nota no vault')
expect(app).toContain('demaestro:open-vault-compose')
expect(createNode).toContain('vaultPath: opts.vaultPath ?? null')
expect(readme).toContain('Nota no vault')
```
Em `tests/preset-chat-ui.test.ts`:
```ts
expect(chat).toContain('preset-chat-agent')
expect(chat).toContain('preset-chat-send')
expect(chat).toContain('Objetivo / Comando / Prompt inicial / Critérios')
expect(chat).toContain('api.ask(')
expect(chat).toContain('Aplicar como padrão')
```

- [ ] **Step 2: Rodar os testes e confirmar RED**

Run: `npx vitest run tests/vault-compose-ui.test.ts tests/preset-chat-ui.test.ts tests/toolbar-parity.test.ts`
Expected: FAIL com "Failed to resolve import .../VaultComposeDialog".

- [ ] **Step 3: Implementar diálogos e dock**

`VaultComposeDialog({ open, onClose })`: ao abrir, carregar `api.vaultStatus()` e `api.vaultList()`; derivar pastas únicas dos caminhos (`path.split('/').slice(0, -1).join('/')`) e incluir `''` como `(raiz do vault)`; estados `folder`, `title`, `content`, `agent`, `response`, `error`. Terminais vêm de `useWorkspace((s) => s.workspace.nodes.filter((n) => n.type === 'terminal'))`. **Pedir revisão à IA** monta prompt contendo `Pastas do vault: ...`, `Rascunho: ...` e a pergunta `Posso adicionar esta nota ao vault? Está boa assim? Sugira ajustes.`; chama `api.ask(agent, prompt)` e mostra a resposta em `<pre id="vault-compose-response">`. **Usar resposta** copia a resposta para `content`. **Criar nota no vault** calcula `relative = folder ? folder + '/' + vaultNotePath(title) : vaultNotePath(title)`, valida com `isSafeVaultPath`, grava com `api.vaultWrite`, cria nó `createCanvasNode('note', ..., { title, content, vaultPath: relative })`, adiciona, seleciona e fecha. Sem vault, desabilitar os botões e mostrar aviso com `demaestro:open-settings`.

`PresetChatDialog({ open, onClose })`: mesmo carregamento de terminais; caixa de log `id="preset-chat-log"` com mensagens; campo `id="preset-chat-input"`; botão **Enviar** usa `api.ask`; três sugestões rápidas com prompts padronizados no formato `Objetivo / Comando / Prompt inicial / Critérios`; **Salvar no vault** grava a última resposta via `api.vaultWrite(vaultNotePath('Preset ' + titulo), texto)` e cria nota vinculada; seletor `id="preset-chat-default"` com `PRESET_IDS` e botão **Aplicar como padrão** chama `useSettings.getState().setSettings({ defaultPreset })`. Sem terminal, mostrar mensagem orientando abrir um.

`QuickActions()`: dois botões com `aria-label` `Nota no vault` e `Chat de preset`, disparando os eventos acima; renderizados em `<div className="quick-dock">`. Em `App.tsx`, adicionar estados dos diálogos, listeners dos eventos e renderização após `ContextToolbar`. Em `createNode.ts`, estender `CreateNodeOptions` com `vaultPath?: string | null`; no ramo `note`, usar `vaultPath: opts.vaultPath ?? null`, `stack: opts.vaultPath ? 'Obsidian' : null`, `mode: opts.vaultPath ? 'preview' : 'edit'`. Atualizar README com o novo fluxo. Adicionar CSS para `.quick-dock`, `.quick-action`, `.compose-*`, `.chat-*` e `.preset-*`.

- [ ] **Step 4: Rodar os testes e confirmar GREEN**

Run: `npx vitest run tests/vault-compose-ui.test.ts tests/preset-chat-ui.test.ts tests/toolbar-parity.test.ts tests/settings-dialog.test.ts`
Expected: PASS (toolbar continua com 8 botões).

- [ ] **Step 5: Commit**

```bash
git add src/renderer/src/canvas/VaultComposeDialog.tsx src/renderer/src/canvas/PresetChatDialog.tsx src/renderer/src/canvas/QuickActions.tsx src/renderer/src/canvas/createNode.ts src/renderer/src/App.tsx src/renderer/src/styles.css README.md tests/vault-compose-ui.test.ts tests/preset-chat-ui.test.ts
git commit -m "feat: nota no vault com revisão e chat de preset"
```

### Task 5: Verificação final

**Files:** nenhum código novo.

- [ ] **Step 1: Rodar verificação completa com log**

Run:
```bash
$log = "C:\Users\keila\AppData\Local\Temp\opencode\demaestro-polish-final.log"
& { npm run typecheck; npm test; npm run build:dir; npm run build } *>&1 | Tee-Object -FilePath $log
Select-String -Path $log -Pattern 'IMPORT_IS_UNDEFINED','EPERM','ERROR','Failed'
git status --short
```
Expected: typecheck OK, testes verdes, builds OK, nenhum padrão de erro, árvore limpa.

- [ ] **Step 2: Registrar no ledger e encerrar**

Adicionar ao `.superpowers/sdd/.../progress.md` (ou criar ledger equivalente) o resultado da verificação e o HEAD final. Não fazer push.
