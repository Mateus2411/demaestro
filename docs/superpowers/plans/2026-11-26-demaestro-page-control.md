# Controle de Portal pelo Terminal — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) ou superpowers:executing-plans para implementar este plano task a task. Steps usam checkbox (`- [x]`) para tracking.

**Goal:** Permitir que um agente em um terminal inspecione e manipule um portal aberto no canvas com comandos `omaestri page ...`, recebendo o resultado imediato de cada ação.

**Architecture:** Um `PageController` no processo principal mantém o mapa `portalId -> webContentsId`, valida a origem atual e executa snippets JavaScript pré-compilados com `webContents.executeJavaScript`. O renderer apenas registra/desregistra o `webContentsId` do `<webview>`; o CLI resolve o alvo por id/nome como `send` já faz, e nenhuma ação recebe código do chamador.

**Tech Stack:** Electron 45.5.0, TypeScript 5.9.3, React 19.3.1, Zustand 5.1.0, Vitest 5.1.2. Sem novas dependências.

**Spec:** `docs/superpowers/specs/2026-11-26-demaestro-page-control-design.md`

## Global Constraints

- Sem novas dependências; ícones SVG inline, CSS puro, UI em português.
- `allowedOrigins` padrão `['*']`; origem vazia falha fechado; `file://` vira `null` e, com allowlist explícita, exige `null` na lista (regra de `src/shared/origins.ts`).
- `pageControlEnabled` padrão `true`; `pageActionTimeout` padrão `5000`, limitado a 500–30000 ms.
- `PAGE_LIMITS`: seletor 500 chars, termo 500 chars, texto 10000 chars, snapshot 20000 chars, até 100 correspondências.
- Nenhum `eval` arbitrário; apenas ações `snapshot`, `find`, `click`, `fill`, `press`.
- Frame principal apenas; iframes fora desta versão.
- `executeJavaScript(code, userGesture)` com `userGesture: true` somente em `click`, `fill` e `press`.
- `page:attach` aceita apenas `getType() === 'webview'` e `contents.hostWebContents === mainWindow.webContents` (identidade do objeto).
- Verificação obrigatória: `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build`; nenhum `IMPORT_IS_UNDEFINED`, `EPERM` ou erro nos logs.

## Review Focus

- Origem `file://`/`null` com allowlist explícita deve ser recusada antes de executar script — teste em Task 2, Step 1.
- `page:attach` recebendo o `webContents` da própria janela deve ser recusado — teste em Task 2, Step 1.
- Input controlado por React/Vue: `fill` precisa usar setter nativo e disparar `input`/`change`, senão o próximo `snapshot` não muda — teste em Task 1, Step 1.
- `press ... Enter` precisa submeter o formulário (`requestSubmit`), não só emitir `keydown` — teste em Task 1, Step 1.
- `executeJavaScript` pendurado deve estourar `pageActionTimeout` em vez de travar o CLI — teste em Task 2, Step 1.

---

### Task 1: Fundação compartilhada (tipos, settings e ações)

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/shared/settings.ts`
- Create: `src/shared/pageActions.ts`
- Test: `tests/pageActions.test.ts`, `tests/settings.test.ts`

**Interfaces:**
- Consumes: `AppSettings` e `normalizeSettings` existentes.
- Produces: `PageActionName = 'snapshot' | 'find' | 'click' | 'fill' | 'press'`; `PageActionRequest { portalId, action, selector?, text?, term?, index?, max? }`; `PageRunResult { portal: { id, name, url }, origin, action, result: Record<string, unknown> }`; `PAGE_LIMITS`; `normalizePageAction(raw: unknown): PageActionRequest | null`; `buildPageScript(req: PageActionRequest): string`; `normalizePageResult(raw: unknown, maxChars: number): Record<string, unknown>`; `AppSettings.pageControlEnabled` e `AppSettings.pageActionTimeout`.

- [x] **Step 1: Escrever teste que falha para validação e scripts**

Em `tests/pageActions.test.ts`, usar Vitest com:
```ts
expect(normalizePageAction({ action: 'click', portalId: 'p1', selector: 'button', index: 2 }))
  .toEqual({ portalId: 'p1', action: 'click', selector: 'button', index: 2 })
expect(normalizePageAction({ action: 'eval', portalId: 'p1' })).toBeNull()
expect(normalizePageAction({ action: 'fill', portalId: 'p1', selector: 'x'.repeat(501), text: 'ok' })).toBeNull()

const fill = buildPageScript({ portalId: 'p1', action: 'fill', selector: '#q', text: 'ola' })
expect(fill).toContain('HTMLInputElement.prototype')
expect(fill).toContain('InputEvent')
expect(fill).toContain('change')

const enter = buildPageScript({ portalId: 'p1', action: 'press', selector: '#q', text: 'Enter' })
expect(enter).toContain('requestSubmit')
```
Também testar que `normalizePageResult({ title: 'x'.repeat(30000) }, 20)` devolve `title` com 20 chars.

- [x] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/pageActions.test.ts`
Expected: falha com "Cannot find module '../src/shared/pageActions'".

- [x] **Step 3: Implementar `src/shared/pageActions.ts`**

`normalizePageAction` aparar strings, exigir `portalId` não vazio, rejeitar ação fora da whitelist, aplicar limites de `PAGE_LIMITS`, converter `index` para inteiro 0–99 (padrão 0) e `max` para 1–100 (padrão 50). `buildPageScript` devolver uma IIFE que retorna: `snapshot` → `{ title, url, heading, text, buttons, links, inputs, forms }`; `find` → `{ matches: [{ tag, text, selector }] }`; `click`/`fill`/`press` → `{ target: { tag, text }, url, title }`. Usar `document.querySelector` do frame principal e estado pós-ação. `fill` usa setter nativo de `HTMLInputElement`/`HTMLTextAreaElement`/`HTMLSelectElement`, dispara `InputEvent` `input` e `change` com `bubbles: true`, e trata `contenteditable` com `textContent` + `input`. `press` com `Enter` dispara `keydown`/`keypress`/`keyup` e chama `form.requestSubmit()` (ou clica o primeiro submit). `normalizePageResult` converter valores para string/array e cortar texto em `maxChars`.

- [x] **Step 4: Adicionar campos ao settings e testar**

Em `tests/settings.test.ts`, adicionar:
```ts
expect(normalizeSettings({ pageControlEnabled: 'no', pageActionTimeout: 1 }))
  .toMatchObject({ pageControlEnabled: true, pageActionTimeout: 500 })
expect(normalizeSettings({ pageActionTimeout: 99999 }).pageActionTimeout).toBe(30000)
```
Em `src/shared/types.ts`, incluir `pageControlEnabled: boolean` e `pageActionTimeout: number` em `AppSettings`/`DEFAULT_SETTINGS`. Em `src/shared/settings.ts`, normalizar com `typeof === 'boolean'` e `boundedNumber(value, 500, 30000, 5000)`.

- [x] **Step 5: Rodar testes e confirmar GREEN**

Run: `npx vitest run tests/pageActions.test.ts tests/settings.test.ts`
Expected: todos passam.

- [x] **Step 6: Commit**

```bash
git add src/shared/types.ts src/shared/settings.ts src/shared/pageActions.ts tests/pageActions.test.ts tests/settings.test.ts
git commit -m "feat: adicionar ações e configurações de controle de portal"
```

### Task 2: PageController no processo principal

**Files:**
- Create: `src/main/pageController.ts`
- Test: `tests/pageController.test.ts`

**Interfaces:**
- Consumes: `PageActionRequest`, `PageRunResult`, `PAGE_LIMITS` de Task 1; `originAllowed` de `src/shared/origins.ts`; `AppSettings`, `PortalSummary`.
- Produces: `class PageController` com `constructor(getMainWindow: () => BrowserWindow | null, getSettings: () => AppSettings)`, `attach(portalId: string, webContentsId: number): boolean`, `detach(portalId: string): void`, `run(portal: PortalSummary, req: PageActionRequest): Promise<PageRunResult>`.

- [x] **Step 1: Escrever teste que falha com mocks de Electron**

Em `tests/pageController.test.ts`, usar `vi.mock('electron', () => ({ webContents: { fromId: vi.fn() } }))`. Criar `main = { webContents: { id: 1 } }`, `guest = { getType: () => 'webview', hostWebContents: main.webContents, getURL: () => 'https://example.com/page', executeJavaScript: vi.fn().mockResolvedValue({ title: 'Ok' }) }`. Testar:
```ts
expect(controller.attach('p1', 7)).toBe(true)
expect(controller.attach('p2', 8)).toBe(false) // getType() === 'window'
expect(controller.attach('p3', 9)).toBe(false) // hostWebContents diferente
await expect(controller.run({ id: 'Missing', name: 'X', url: '' }, req)).rejects.toThrow(/conectad/i)
```
Com `allowedOrigins: ['https://permitido.test']`, esperar rejeição e `executeJavaScript` não chamado. Com `allowedOrigins: ['*']`, `snapshot` chama `executeJavaScript(script, false)` e `click` chama `executeJavaScript(script, true)`. Com `pageActionTimeout: 500` e promise pendurada, esperar rejeição com `/timeout/i`.

- [x] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/pageController.test.ts`
Expected: falha com "Cannot find module '../src/main/pageController'".

- [x] **Step 3: Implementar `PageController`**

`attach` valida `fromId`, `getType()` e `hostWebContents` contra `getMainWindow()?.webContents` antes de `Map.set`. `detach` remove a entrada. `run` verifica `pageControlEnabled`, presença do portal, origem com `new URL(contents.getURL()).origin` e `originAllowed`, constrói o script via `buildPageScript`, aplica `Promise.race` com timer de `getSettings().pageActionTimeout` e normaliza o resultado com `normalizePageResult(..., PAGE_LIMITS.snapshot)`. Erros em português: `controle de portal desabilitado`, `portal não conectado`, `origem não permitida`, `ação expirou`.

- [x] **Step 4: Rodar teste e confirmar GREEN**

Run: `npx vitest run tests/pageController.test.ts`
Expected: todos passam.

- [x] **Step 5: Commit**

```bash
git add src/main/pageController.ts tests/pageController.test.ts
git commit -m "feat: adicionar controlador de página no main"
```

### Task 3: IPC e comando `page` no CLI bridge

**Files:**
- Modify: `src/main/index.ts`
- Modify: `src/main/cliBridge.ts`
- Test: `tests/cliBridge.test.ts`

**Interfaces:**
- Consumes: `PageController` de Task 2, `normalizePageAction` de Task 1, `resolveTarget` existente.
- Produces: `CliBridge` com assinatura `constructor(pty, askRenderer, appVersion, bus = new MessageBus(), getSettings = () => DEFAULT_SETTINGS, pageController?: PageController)`; IPCs `page:attach` e `page:detach`.

- [x] **Step 1: Escrever teste que falha no `CliBridge`**

Em `tests/cliBridge.test.ts`, criar `controller = { run: vi.fn().mockResolvedValue({ ok: true }) }`. Adicionar:
```ts
const res = await bridge.handle(baseReq('page', { action: 'snapshot', target: 'Docs' }))
expect(controller.run).toHaveBeenCalledWith(
  { id: 'p1', name: 'Docs', url: 'https://example.com' },
  expect.objectContaining({ action: 'snapshot', portalId: 'p1' })
)
```
`askRenderer` deve devolver `portals: [{ id: 'p1', name: 'Docs', url: 'https://example.com' }]`. Testar também: `pageControlEnabled: false` → erro; `action: 'eval'` → erro; `action: 'list'` → só portais.

- [x] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/cliBridge.test.ts`
Expected: falha com "unknown command: page".

- [x] **Step 3: Implementar caso `page` no `CliBridge`**

Ler `action` de `req.args.action`, resolver portal com `askRenderer('list')` + `resolveTarget(portals, target, 'portal')`, normalizar com `normalizePageAction({ ...req.args, portalId: portal.id })` e chamar `controller.run(portal, req)`. Para `list`, devolver `{ portals }`. Erros devolvidos como `CliResponse` com mensagem em português. Manter parâmetro opcional para não quebrar testes existentes.

- [x] **Step 4: Registrar IPCs no main**

Em `src/main/index.ts`, instanciar `const pageController = new PageController(() => mainWindow, () => settings)`, passar como 6º argumento ao `CliBridge` e registrar `ipcMain.handle('page:attach', (_e, portalId, webContentsId) => pageController.attach(String(portalId), Number(webContentsId)))` e `ipcMain.handle('page:detach', (_e, portalId) => pageController.detach(String(portalId)))`.

- [x] **Step 5: Rodar teste e typecheck**

Run: `npx vitest run tests/cliBridge.test.ts` e `npm run typecheck`
Expected: testes passam; typecheck sem erros.

- [x] **Step 6: Commit**

```bash
git add src/main/index.ts src/main/cliBridge.ts tests/cliBridge.test.ts
git commit -m "feat: expor comando page e IPCs de attach"
```

### Task 4: Registro do webview no renderer e preload

**Files:**
- Create: `src/renderer/src/canvas/portalPageBridge.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/renderer/src/api.ts`
- Modify: `src/renderer/src/canvas/PortalNode.tsx`
- Test: `tests/portal-page-attach.test.ts`

**Interfaces:**
- Consumes: `pageAttach`/`pageDetach` via `api`.
- Produces: `registerPortalPage(api: { pageAttach(portalId: string, webContentsId: number): Promise<boolean> | boolean; pageDetach(portalId: string): void }, portalId: string, webview: { getWebContentsId(): number; addEventListener(type: string, cb: () => void): void; removeEventListener(type: string, cb: () => void): void }): () => void`.

- [x] **Step 1: Escrever teste comportamental do helper**

Em `tests/portal-page-attach.test.ts`, usar um webview falso que guarda listeners e dispara `dom-ready`. Testar:
```ts
const detach = registerPortalPage(api, 'p1', webview as any)
webview.emit('dom-ready')
expect(api.pageAttach).toHaveBeenCalledWith('p1', 77)
detach()
expect(api.pageDetach).toHaveBeenCalledWith('p1')
expect(webview.listenerCount('dom-ready')).toBe(0)
```
Também testar que webview sem `getWebContentsId` não chama `pageAttach`.

- [x] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/portal-page-attach.test.ts`
Expected: falha com "Cannot find module '../src/renderer/src/canvas/portalPageBridge'".

- [x] **Step 3: Implementar helper e ligar ao PortalNode**

`registerPortalPage` registra `dom-ready`, chama `pageAttach` com `getWebContentsId()` e devolve cleanup que remove listener e chama `pageDetach`. Em `PortalNode.tsx`, integrar no efeito que já espera `busPreload`, usando o `webviewRef.current`; em `src/preload/index.ts`, expor `pageAttach`/`pageDetach` via `ipcRenderer.invoke`; em `src/renderer/src/api.ts`, tipar e delegar.

- [x] **Step 4: Rodar teste e typecheck**

Run: `npx vitest run tests/portal-page-attach.test.ts` e `npm run typecheck`
Expected: passam.

- [x] **Step 5: Commit**

```bash
git add src/renderer/src/canvas/portalPageBridge.ts src/preload/index.ts src/renderer/src/api.ts src/renderer/src/canvas/PortalNode.tsx tests/portal-page-attach.test.ts
git commit -m "feat: registrar webview do portal para controle pelo main"
```

### Task 5: Parser e saída do CLI

**Files:**
- Modify: `cli/omaestri.mjs`
- Test: `tests/cli.test.ts`

**Interfaces:**
- Consumes: comando `page` do `CliBridge`.
- Produces: `parseArgv(['page','snapshot','Docs','--selector','main','--max','100'])` → `{ command:'page', args:{ action:'snapshot', target:'Docs', selector:'main', max:100 } }`; `printResult('page', ...)`.

- [x] **Step 1: Escrever testes de parsing e saída**

Em `tests/cli.test.ts`, adicionar:
```ts
expect(parseArgv(['page', 'click', 'Portal1', '#ok', '--index', '1', '--json']))
  .toEqual({ command: 'page', args: { action: 'click', target: 'Portal1', selector: '#ok', index: 1, json: true } })
```
E teste de `printResult('page', {}, { portal: { name: 'Docs' }, action: 'snapshot', result: { title: 'Título', text: 'corpo' } })` contendo `Docs`, `Título` e `corpo`.

- [x] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/cli.test.ts`
Expected: falha no parse de `page`.

- [x] **Step 3: Implementar parser e impressão**

Adicionar flags `--selector`, `--index`, `--max`, `--target` em `parseArgv`; para `page`, primeiro positional é `action` (padrão `list`), segundo é `target`, terceiro vira `selector` para `click`/`fill`/`press`, `term` para `find`, `text` para `fill`. Em `printResult`, tratar `command === 'page'`: com `--json`, JSON já aplicado; sem JSON, imprimir `portal.name`, `action` e os principais campos de `result` em português.

- [x] **Step 4: Rodar teste e confirmar GREEN**

Run: `npx vitest run tests/cli.test.ts`
Expected: todos passam.

- [x] **Step 5: Commit**

```bash
git add cli/omaestri.mjs tests/cli.test.ts
git commit -m "feat: adicionar comandos page no CLI"
```

### Task 6: Configurações, documentação e verificação final

**Files:**
- Modify: `src/renderer/src/canvas/SettingsDialog.tsx`
- Modify: `README.md`
- Modify: `tests/settings-dialog.test.ts`

**Interfaces:**
- Consumes: `pageControlEnabled`, `pageActionTimeout`, `boundedNumber`.

- [x] **Step 1: Escrever teste que falha no diálogo**

Em `tests/settings-dialog.test.ts`, adicionar asserções para `Controle de portal`, `Permitir controle de portais`, `Timeout de ação` e `id="settings-page-timeout"` no HTML renderizado.

- [x] **Step 2: Rodar e confirmar RED**

Run: `npx vitest run tests/settings-dialog.test.ts`
Expected: falha por strings ausentes.

- [x] **Step 3: Implementar linhas no diálogo**

Adicionar seção "Controle de portal" com checkbox ligado a `pageControlEnabled` e campo numérico com estado local, `boundedNumber(value, 500, 30000, settings.pageActionTimeout)`, commit no blur e no `closeDialog`, usando o padrão já existente para fonte/timeout do bus.

- [x] **Step 4: Documentar no README**

Acrescentar exemplos:
```powershell
omaestri page list
omaestri page snapshot "Docs"
omaestri page find "Docs" "preço"
omaestri page click "Docs" "button.confirmar"
omaestri page fill "Docs" "#busca" "termo"
omaestri page press "Docs" "#busca" Enter
```
Explicar que a origem precisa estar em `allowedOrigins` (`null` para `file://`), que as ações são pré-definidas, que iframes ficam de fora e que `Ctrl+,` controla permissão/timeout.

- [x] **Step 5: Verificação completa**

Run:
```powershell
npm run typecheck
npm test
npm run build:dir
npm run build
```
Expected: exit 0; sem `IMPORT_IS_UNDEFINED`, `EPERM`, `ERROR` ou `Failed` no log.

- [x] **Step 6: Commit**

```bash
git add src/renderer/src/canvas/SettingsDialog.tsx README.md tests/settings-dialog.test.ts
git commit -m "docs: documentar controle de portal e finalizar configurações"
```
