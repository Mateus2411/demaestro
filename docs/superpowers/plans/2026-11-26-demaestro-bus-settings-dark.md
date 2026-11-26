# Bus local, configurações e modo escuro — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar comunicação terminal↔terminal↔web por um bus local, painel de configurações persistido e modo escuro ao Demaestro.

**Architecture:** Configurações vivem em `settings.json` no `userData`, com normalização pura em `src/shared` e persistência atômica no main; o renderer aplica o tema via `data-theme` no `<html>` e persiste cada mudança por IPC. O bus é um `EventEmitter` no processo principal, alimentado pelo CLI autenticado e por mensagens `sendToHost` dos webviews; o renderer entrega mensagens aos portais pelo registro existente.

**Tech Stack:** Electron 45, React 19, Zustand 5, TypeScript 5.9, Vitest 5, CSS puro. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-11-26-demaestro-bus-settings-dark.md`

## Global Constraints

- Tema padrão: `light`. UI em português. Nenhuma dependência nova.
- Preservar `ask`, `say`, `check`, `note`, `portal`, `recall`, canvas, cordas, PTY, autossave e atalhos existentes.
- Configurações: `theme: 'light'|'dark'|'system'`, `showGrid: true`, `terminalFontSize: 13`, `defaultPreset: 'shell'`, `busEnabled: true`, `allowedOrigins: ['*']`, `busReplyTimeout: 10000`.
- Bus: histórico máximo de 500 mensagens; origens permitidas validadas no main; página não autorizada nunca recebe mensagens.
- Verificação obrigatória ao final de cada task afetada: `npm run typecheck` e `npm test`.
- Sem push, merge ou redeploy; apenas commits locais.

## Review Focus

- Webview de origem fora da allowlist tentando `demaestro.send(...)` → main descarta, sem entrega e sem erro no app → teste em Task 4: `rejects origin outside allowlist`.
- `omaestri inbox --wait` sem mensagem nova → retorna lista vazia no timeout, sem travar → teste em Task 3: `inbox wait returns empty at timeout`.
- `settings.json` corrompido ou com valores fora do intervalo → defaults seguros, app abre → teste em Task 1: `normalizes invalid settings`.
- Tema `system` sem preferência explícita → legibilidade em claro e escuro via media query → teste em Task 2: `system theme media query`.
- `send` para alvo inexistente com `busEnabled: false` → erro explícito em vez de silêncio → teste em Task 3: `disabled bus rejects send`.
- Portal após pesquisa/navegação → webview encolhe e aparece faixa branca abaixo → teste em Task 5: `pins the webview to the node body`.

---

### Task 1: Configurações persistidas e tema aplicado

**Files:**
- Modify: `src/shared/types.ts`
- Create: `src/shared/settings.ts`
- Create: `src/main/settings.ts`
- Modify: `src/main/index.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/renderer/src/api.ts`
- Create: `src/renderer/src/settings.ts`
- Modify: `src/renderer/src/App.tsx`
- Test: `tests/settings.test.ts`

**Interfaces:**
- Consumes: `app.getPath('userData')`, `ipcMain.handle`, `contextBridge`, `create` de `zustand`.
- Produces:
  - `ThemeMode`, `AppSettings`, `DEFAULT_SETTINGS` em `src/shared/types.ts`.
  - `normalizeSettings(raw: unknown): AppSettings` em `src/shared/settings.ts`.
  - `loadSettings(): AppSettings`, `saveSettings(s: AppSettings): void` em `src/main/settings.ts`.
  - `useSettings` (Zustand) com `{ settings: AppSettings, setSettings(patch: Partial<AppSettings>): void }` e `applyTheme(settings: AppSettings): void` em `src/renderer/src/settings.ts`.
  - Bridge: `loadSettings(): Promise<AppSettings>`, `saveSettings(s: AppSettings): Promise<void>`.

- [ ] **Step 1: Write the failing test**

`tests/settings.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS } from '../src/shared/types'
import { normalizeSettings } from '../src/shared/settings'

describe('settings', () => {
  it('has the approved defaults', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      theme: 'light', showGrid: true, terminalFontSize: 13, defaultPreset: 'shell',
      busEnabled: true, allowedOrigins: ['*'], busReplyTimeout: 10000
    })
  })
  it('normalizes invalid settings', () => {
    expect(normalizeSettings({ theme: 'neon', terminalFontSize: 99, defaultPreset: 'x',
      allowedOrigins: 'https://a.test', busReplyTimeout: -1, showGrid: 'no' })).toEqual({
      ...DEFAULT_SETTINGS,
      terminalFontSize: 20, defaultPreset: 'shell', allowedOrigins: ['https://a.test'],
      busReplyTimeout: 100
    })
  })
  it('keeps valid values', () => {
    expect(normalizeSettings({ theme: 'dark', terminalFontSize: 11 }).theme).toBe('dark')
    expect(normalizeSettings({ terminalFontSize: 11 }).terminalFontSize).toBe(11)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/settings.test.ts`
Expected: FAIL — módulos `../src/shared/settings` e `DEFAULT_SETTINGS` não existem.

- [ ] **Step 3: Implement settings model, persistence, IPC e store**

Em `src/shared/types.ts`, declarar `ThemeMode`, `AppSettings` (campos exatos do teste) e `DEFAULT_SETTINGS` congelado por valor. Em `src/shared/settings.ts`, `normalizeSettings` — `theme` ∈ {light,dark,system} senão default; `terminalFontSize` clamp 10..20; `defaultPreset` ∈ `PRESET_IDS` senão `shell`; `showGrid`/`busEnabled` só boolean; `allowedOrigins` aceita `string[]` ou string separada por vírgula/newline (trim, filtra vazio, senão `['*']`); `busReplyTimeout` clamp 100..60000.

Em `src/main/settings.ts`: `settingsFile()` = `join(app.getPath('userData'), 'settings.json')`; `loadSettings()` lê e normaliza, retornando defaults em arquivo ausente/inválido; `saveSettings()` escreve em `.tmp` e renomeia, igual a `workspace.ts`.

Em `src/main/index.ts`: manter `let settings: AppSettings = loadSettings()`; handlers `settings:load` (retorna a cópia atual) e `settings:save` (normaliza, atribui e salva). Em `src/preload/index.ts` e `src/renderer/src/api.ts`, expor os dois métodos com os nomes da Interfaces.

Em `src/renderer/src/settings.ts`: store Zustand com `settings: DEFAULT_SETTINGS` e `setSettings` mesclando patch; `applyTheme` define `document.documentElement.dataset.theme` e `style.colorScheme` (`dark` → `dark`, `system` → ficar só no CSS). Em `App.tsx`, dentro do `useEffect` existente: carregar settings com `api.loadSettings()`, aplicar tema e registrar `useSettings.subscribe` que aplica tema e chama `api.saveSettings` a cada mudança; remover no cleanup.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/settings.test.ts && npm run typecheck`
Expected: PASS (3 testes) e typecheck sem erros.

- [ ] **Step 5: Commit**

`git add -A && git commit -m "feat: adicionar configurações persistidas e aplicação de tema"`

---

### Task 2: Painel de configurações e modo escuro

**Files:**
- Modify: `src/renderer/src/styles.css`
- Create: `src/renderer/src/canvas/SettingsDialog.tsx`
- Modify: `src/renderer/src/canvas/WorkspaceSidebar.tsx`
- Modify: `src/renderer/src/App.tsx`
- Test: `tests/settings-dialog.test.ts`, `tests/dark-theme.test.ts`, `tests/workspace-sidebar.test.ts`

**Interfaces:**
- Consumes: `useSettings`, `applyTheme` (Task 1), `Icon` (`name="settings"` a ser adicionado em `Icons.tsx`).
- Produces: `SettingsDialog({ open, onClose }: { open: boolean; onClose(): void })`; evento global `demaestro:open-settings` disparado pela engrenagem e pelo atalho `Ctrl+,`, ouvido por `App`.

- [ ] **Step 1: Write the failing tests**

`tests/settings-dialog.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SettingsDialog } from '../src/renderer/src/canvas/SettingsDialog'

describe('settings dialog', () => {
  it('exposes every settings group with accessible controls', () => {
    const html = renderToStaticMarkup(createElement(SettingsDialog, { open: true, onClose: () => {} }))
    for (const label of ['Tema', 'Mostrar grade', 'Tamanho da fonte do terminal',
      'Preset padrão', 'Bus de mensagens', 'Origens permitidas', 'Timeout de resposta']) {
      expect(html).toContain(label)
    }
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-modal="true"')
  })
  it('renders nothing when closed', () => {
    expect(renderToStaticMarkup(createElement(SettingsDialog, { open: false, onClose: () => {} }))).toBe('')
  })
})
```

`tests/dark-theme.test.ts`:
```ts
import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'
const css = readFileSync('src/renderer/src/styles.css', 'utf8')
describe('dark theme', () => {
  it('defines dark tokens and a system preference fallback', () => {
    expect(css).toContain(':root[data-theme="dark"]')
    expect(css).toContain('@media (prefers-color-scheme: dark)')
    expect(css).toContain('data-theme="system"')
  })
  it('overrides fixed light surfaces in dark mode', () => {
    expect(css).toMatch(/data-theme="dark"[\s\S]*\.workspace-card/)
    expect(css).toMatch(/data-theme="dark"[\s\S]*\.toolbar/)
  })
})
```

Em `tests/workspace-sidebar.test.ts`, acrescentar: `expect(html).toContain('aria-label="Configurações"')` e `expect(source).toContain('name="settings"')`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/settings-dialog.test.ts tests/dark-theme.test.ts tests/workspace-sidebar.test.ts`
Expected: FAIL — componente e tokens ainda não existem.

- [ ] **Step 3: Implement dialog, gear, shortcut e CSS do tema**

`SettingsDialog` usa `useSettings((s) => s.settings)` e `setSettings`, com `<select aria-label="Tema">` (Claro/Escuro/Sistema), checkbox de grade, `<input type="number" min=10 max=20>` de fonte, `<select>` de preset (`PRESET_IDS`), checkbox do bus, `<textarea>` de origens (uma por linha; `split(/[\n,]/)`) e `<input type="number" min=100 max=60000>` de timeout. Fecha com Esc (listener `keydown` enquanto aberto) e botão "Fechar". Sem portal externo; `role="dialog"` e `aria-modal="true"` no container.

Em `Icons.tsx`, adicionar ícone `settings` (engrenagem simples, mesmo `stroke-width` dos demais) e incluí-lo na lista de ícones testada em `tests/visual-system.test.ts`. Na sidebar, botão com `title="Configurações"`, `aria-label="Configurações"` e `onClick={() => window.dispatchEvent(new Event('demaestro:open-settings'))}`. Em `App.tsx`: estado `settingsOpen`, listener do evento, atalho `Ctrl+,` (com `event.preventDefault()`) e renderização de `<SettingsDialog open={settingsOpen} onClose={...} />`. O atalho deve ser checado depois do guard de INPUT/TEXTAREA.

Em `styles.css`: adicionar `:root[data-theme="dark"]` com `--bg-canvas:#111318`, `--grid:#1c2028`, `--sidebar-bg:#1b2430`, `--surface:rgba(28,32,40,.82)`, `--surface-solid:#1c2028`, `--surface-muted:#232933`, `--border:rgba(255,255,255,.12)`, `--border-strong:rgba(255,255,255,.2)`, `--text:#eef1f5`, `--text-secondary:#a9b1bd`, `--text-tertiary:#7c8592`, `--accent:#5aa9ff`, `--accent-soft:rgba(90,169,255,.14)`, `--note-bg:#3a3520`, `--note-header:rgba(255,214,10,.2)`, `--note-text:#f4edcf`, `--shadow-node:0 3px 10px rgba(0,0,0,.5)`, `--shadow-float:0 2px 8px rgba(0,0,0,.4)`, `color-scheme:dark`. Repetir os overrides dentro de `@media (prefers-color-scheme: dark) { :root[data-theme="system"] { ... } }`. Ajustar superfícies fixas com seletores escuros para `.sidebar-plus`, `.sidebar-search`, `.workspace-card`, `.sidebar-plus:hover`, `.toolbar`, `.context-toolbar`, `.dialog`, `.zoom-controls`, `.minimap`, `.empty-state` (usar os nomes reais presentes no CSS). Estilos do modal: `.settings-dialog`, `.settings-section`, `.settings-row`, fundo `var(--surface-solid)`, borda `var(--border)`, raio 12px, centralizado, z-index acima da sidebar.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run tests/settings-dialog.test.ts tests/dark-theme.test.ts tests/workspace-sidebar.test.ts tests/visual-system.test.ts && npm run typecheck`
Expected: PASS e typecheck limpo.

- [ ] **Step 5: Commit**

`git add -A && git commit -m "feat: adicionar painel de configurações e modo escuro"`

---

### Task 3: Bus local e comandos do CLI

**Files:**
- Modify: `src/shared/types.ts`
- Create: `src/main/messageBus.ts`
- Modify: `src/main/cliBridge.ts`
- Modify: `cli/omaestri.mjs`
- Test: `tests/messageBus.test.ts`, `tests/cliBridge.test.ts`, `tests/cli.test.ts`

**Interfaces:**
- Consumes: `CliRequest`, `CliResponse`, `AppSettings`, `DEFAULT_SETTINGS`, `PtyManager`, `askRenderer`.
- Produces: `BusMessage` em `shared/types.ts`; `MessageBus` com `publish(input: Omit<BusMessage,'id'|'ts'> & { id?: string }): BusMessage`, `reply(id: string, text: string): BusMessage | null`, `inbox(to: string, limit?: number, since?: string): BusMessage[]`, `get(id: string): BusMessage | undefined`, `history(): BusMessage[]`, evento `'message'` com o `BusMessage`. `CliBridge(pty, askRenderer, appVersion, bus?, getSettings?)`.

- [ ] **Step 1: Write the failing tests**

`tests/messageBus.test.ts`:
```ts
import { describe, it, expect, vi } from 'vitest'
import { MessageBus } from '../src/main/messageBus'

describe('MessageBus', () => {
  it('publishes, delivers to inbox and limits history', () => {
    const bus = new MessageBus()
    const onMessage = vi.fn()
    bus.on('message', onMessage)
    for (let i = 0; i < 510; i++) bus.publish({ from: 'cli', to: 'canal', text: 'm' + i })
    expect(bus.history().length).toBe(500)
    expect(onMessage).toHaveBeenCalledTimes(510)
    expect(bus.inbox('canal', 2).map((m) => m.text)).toEqual(['m509', 'm508'])
  })
  it('replies to the original sender and finds by id', () => {
    const bus = new MessageBus()
    const first = bus.publish({ from: 'portal-1', to: 'term-1', text: 'oi' })
    const answer = bus.reply(first.id, 'recebido')
    expect(answer?.to).toBe('portal-1')
    expect(bus.get(first.id)?.text).toBe('oi')
  })
  it('ignores empty targets and text', () => {
    const bus = new MessageBus()
    expect(() => bus.publish({ from: 'cli', to: '', text: 'oi' })).toThrow()
    expect(() => bus.publish({ from: 'cli', to: 'x', text: '' })).toThrow()
  })
})
```

Em `tests/cliBridge.test.ts`, acrescentar casos com `const bus = new MessageBus(); const bridge = new CliBridge(pty as any, askRenderer, '1.0.0', bus, () => settings)`:
```ts
it('send writes to a terminal and records the message', async () => {
  const pty = makePty({ list: vi.fn().mockReturnValue([{ id: 't1', status: 'idle' }]) })
  const askRenderer = vi.fn().mockResolvedValue({ agents: [{ id: 't1', name: 'A', status: 'idle', preset: 'shell' }], portals: [] })
  const bus = new MessageBus()
  const res = await new CliBridge(pty as any, askRenderer, '1.0.0', bus).handle(baseReq('send', { target: 'A', text: 'oi' }, 'self'))
  expect(res.ok).toBe(true)
  expect(pty.write).toHaveBeenCalledWith('t1', 'oi\r')
  expect(bus.inbox('t1')[0].text).toBe('oi')
})
it('disabled bus rejects send', async () => {
  const res = await new CliBridge(makePty() as any, vi.fn().mockResolvedValue({ agents: [], portals: [] }), '1.0.0', new MessageBus(), () => ({ ...DEFAULT_SETTINGS, busEnabled: false })).handle(baseReq('send', { target: 'x', text: 'oi' }))
  expect(res.ok).toBe(false)
  expect(res.error).toMatch(/desabilitado|disabled/i)
})
it('reply targets the original sender', async () => {
  const bus = new MessageBus()
  const msg = bus.publish({ from: 'web', to: 'self', text: 'pergunta' })
  const res = await new CliBridge(makePty() as any, vi.fn().mockResolvedValue({ agents: [], portals: [] }), '1.0.0', bus).handle(baseReq('reply', { id: msg.id, text: 'resposta' }))
  expect(res.ok).toBe(true)
  expect(bus.inbox('web')[0].text).toBe('resposta')
})
it('inbox wait returns empty at timeout', async () => {
  const bus = new MessageBus()
  const res = await new CliBridge(makePty() as any, vi.fn().mockResolvedValue({ agents: [], portals: [] }), '1.0.0', bus).handle(baseReq('inbox', { target: 'self', wait: 300 }))
  expect(res.ok).toBe(true)
  expect(res.data).toEqual([])
})
```

Em `tests/cli.test.ts`, verificar que `parseArgv(['send','A','oi','--json'])` → `{ command:'send', args:{ target:'A', text:'oi', json:true } }`, `parseArgv(['inbox','--wait','500','--lines','5'])` → args com `wait:500, lines:5`, e `parseArgv(['reply','abc','oi'])` → `{ id:'abc', text:'oi' }`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/messageBus.test.ts tests/cliBridge.test.ts tests/cli.test.ts`
Expected: FAIL — `MessageBus` e comandos novos inexistentes.

- [ ] **Step 3: Implement bus e comandos**

`src/main/messageBus.ts`: `EventEmitter`; ids via `randomBytes(6).toString('hex')`, `ts: Date.now()`. `publish` valida `to`/`text` (string não vazia após trim), empilha, remove o excesso do início e emite `'message'`; `inbox` filtra por `to` (ou `channel === to`), aplica `since` como índice do id no histórico e retorna os últimos `limit` em ordem crescente; `reply` localiza `get(id)` e publica `{ from: msg.to, to: msg.from, channel: msg.channel, text }`.

`src/main/cliBridge.ts`: adicionar 4º e 5º argumentos opcionais ao construtor (`bus`, `getSettings`), com defaults `new MessageBus()` e `() => DEFAULT_SETTINGS`. Em `handle`, antes do `default`:
  - `send`: checar `getSettings().busEnabled`; resolver alvo pelos agentes do renderer (reutilizar `resolveAgent`); se achar terminal, `pty.write(id, text + '\r')` e publicar `{from: req.terminalId || 'cli', to: id, text}`; se não achar terminal, procurar em `portals` do renderer pelo mesmo `resolveAgent`-like (id, título, prefixo) e publicar `to: portal.id`; se não achar, publicar `to: target` como canal. Retornar a mensagem.
  - `reply`: checar `busEnabled`; exigir `id` e `text`; chamar `bus.reply`, erro se mensagem não encontrada.
  - `inbox`: checar `busEnabled`; alvo padrão `req.terminalId`; `wait` em ms (0..60000); quando `wait > 0`, fazer poll de 250 ms até mensagens aparecerem ou expirar o prazo; retornar array (possivelmente vazio) via `setTimeout`/`Promise` sem dependência nova.
  - Mensagens de erro em português contendo "desabilitado" quando o bus estiver off.

`cli/omaestri.mjs`: incluir `send`, `reply`, `inbox` no parser, com `target` + `text` vindos dos positionals (`send <alvo> <texto>`, `reply <id> <texto>`), e `inbox [alvo]` com `--target/--lines/--wait`. Manter `--json` existente.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run tests/messageBus.test.ts tests/cliBridge.test.ts tests/cli.test.ts && npm run typecheck`
Expected: PASS e typecheck limpo.

- [ ] **Step 5: Commit**

`git add -A && git commit -m "feat: adicionar bus local e comandos send/reply/inbox"`

---

### Task 4: Ponte entre portais web e o bus

**Files:**
- Modify: `src/shared/types.ts` (declarar `BusPublishInput`)
- Create: `src/preload/webview.ts`
- Modify: `electron.vite.config.ts`
- Modify: `src/main/index.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/renderer/src/api.ts`
- Modify: `src/renderer/src/canvas/portalRegistry.ts`
- Modify: `src/renderer/src/canvas/PortalNode.tsx`
- Modify: `src/renderer/src/App.tsx`
- Test: `tests/webview-bridge.test.ts`, `tests/portal-delivery.test.ts`

**Interfaces:**
- Consumes: `MessageBus` (Task 3), `AppSettings`/`normalizeSettings` (Task 1), `Portals` registry existente.
- Produces:
  - Bridge renderer ampliado: `busPreload(): Promise<string>`, `busPublish(input: BusPublishInput): Promise<BusMessage | null>`, `onBusMessage(cb: (m: BusMessage) => void): () => void`.
  - `BusPublishInput`: `{ from: string; to: string; text: string; channel?: string; origin?: string; replyTo?: string }`.
  - `PortalApi` ampliado com `accepts(msg: BusMessage): boolean` e `postMessage(msg: BusMessage): void`.
  - `shouldDeliver(targetId: string, subscriptions: Set<string>, msg: BusMessage): boolean` e `portals.deliver(msg: BusMessage): void` em `portalRegistry.ts`.

- [ ] **Step 1: Write the failing tests**

`tests/portal-delivery.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { shouldDeliver } from '../src/renderer/src/canvas/portalRegistry'

const msg = (over: any = {}) => ({ id: 'm1', from: 'cli', to: 'web', text: 'oi', ts: 1, ...over })

describe('portal delivery', () => {
  it('delivers messages addressed to the portal', () => {
    expect(shouldDeliver('web', new Set(), msg())).toBe(true)
  })
  it('delivers subscribed channels and ignores unrelated ones', () => {
    expect(shouldDeliver('web', new Set(['geral']), msg({ to: '', channel: 'geral' }))).toBe(true)
    expect(shouldDeliver('web', new Set(['outro']), msg({ to: '', channel: 'geral' }))).toBe(false)
  })
})
```

`tests/webview-bridge.test.ts` (source-level, com `readFileSync`):
```ts
import { describe, it, expect } from 'vitest'
const preload = readFileSync('src/preload/webview.ts', 'utf8')
const portal = readFileSync('src/renderer/src/canvas/PortalNode.tsx', 'utf8')
const config = readFileSync('electron.vite.config.ts', 'utf8')
const main = readFileSync('src/main/index.ts', 'utf8')

describe('webview bridge', () => {
  it('exposes send/reply/onMessage through sendToHost', () => {
    expect(preload).toContain("'demaestro:send'")
    expect(preload).toContain("'demaestro:reply'")
    expect(preload).toContain('onMessage')
    expect(preload).toContain('contextBridge.exposeInMainWorld')
  })
  it('injects the preload and listens for host messages', () => {
    expect(portal).toContain('preload={busPreload}')
    expect(portal).toContain("'ipc-message'")
    expect(portal).toContain("'demaestro:message'")
  })
  it('builds a dedicated webview preload and gates publishing by origin', () => {
    expect(config).toContain('webview: resolve(__dirname, \'src/preload/webview.ts\')')
    expect(main).toContain('allowedOrigins')
    expect(main).toContain('bus:publish')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/webview-bridge.test.ts tests/portal-delivery.test.ts`
Expected: FAIL — arquivos/função ainda não existem.

- [ ] **Step 3: Implement the web bridge**

`src/preload/webview.ts`: manter `nodeId` recebido via `ipcRenderer.on('demaestro:init', ...)`; expor `window.demaestro = { send(text: string, channel?: string), reply(id: string, text: string), onMessage(cb: (m: any) => void, channel?: string): () => void }`; `send`/`reply` usam `ipcRenderer.sendToHost('demaestro:send' | 'demaestro:reply', payload)`; `onMessage` registra listener em `'demaestro:message'`, filtra por `to === nodeId` ou `channel` inscrito e envia `demaestro:subscribe` ao host quando `channel` é informado.

`electron.vite.config.ts`: `input: { index: ..., webview: resolve(__dirname, 'src/preload/webview.ts') }` no bloco `preload`.

`src/main/index.ts`: criar `const bus = new MessageBus()`; `bus.on('message', (m) => sendToRenderer('bus:message', m))`. Handler `bus:preload` retorna `pathToFileURL(join(__dirname, '../preload/webview.js')).href`. Handler `bus:publish`: se `!settings.busEnabled` retorna `null`; se `origin` informado e não casar com `settings.allowedOrigins` (`*` ou origem exata, `new URL(origin).origin` para comparação) retorna `null`; se `replyTo`, chama `bus.reply(replyTo, text)`; senão `bus.publish({ from, to, text, channel })`. Passar `bus` e `() => settings` para `new CliBridge(...)`.

`src/preload/index.ts` / `src/renderer/src/api.ts`: expor `busPreload`, `busPublish`, `onBusMessage`.

`portalRegistry.ts`: estender `PortalApi` com `accepts` e `postMessage`; adicionar `shouldDeliver(targetId, subscriptions, msg)` — `true` se `msg.to === targetId` ou (`msg.channel` e inscrito); `portals.deliver(msg)` itera registros e chama `postMessage` em quem `accepts(msg)`.

`PortalNode.tsx`: obter `const [busPreload, setBusPreload] = useState('')` via `api.busPreload()`; registrar no `portals` com `postMessage: (m) => webviewRef.current?.send('demaestro:message', m)`, `accepts: (m) => shouldDeliver(portal.id, subscriptionsRef.current, m)`; escutar `ipc-message` no webview para `demaestro:send`/`demaestro:reply`/`demaestro:subscribe`, calculando `origin` com `new URL(webviewRef.current.getURL()).origin` e chamando `api.busPublish(...)`; passar `preload={busPreload}` ao `<webview>` somente quando não vazio.

`App.tsx`: `api.onBusMessage((m) => portals.deliver(m))` no `useEffect` existente, com cleanup.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run tests/webview-bridge.test.ts tests/portal-delivery.test.ts && npm run typecheck`
Expected: PASS e typecheck limpo.

- [ ] **Step 5: Commit**

`git add -A && git commit -m "feat: ligar portais web ao bus local"`

---

### Task 5: Corrigir altura do portal após navegação

**Files:**
- Modify: `src/renderer/src/styles.css:~245-256`
- Test: `tests/portal-layout.test.ts`

**Interfaces:**
- Consumes: `.node-body` (`position: relative; overflow: hidden`) e `.portal-bar` (34px) do CSS existente.
- Produces: webview fixado ao corpo do nó por `top: 34px; bottom: 0`, sem altura percentual dependente da barra.

- [ ] **Step 1: Write the failing test**

`tests/portal-layout.test.ts`:
```ts
import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'
const css = readFileSync('src/renderer/src/styles.css', 'utf8')
describe('portal layout', () => {
  it('pins the webview to the node body', () => {
    expect(css).toMatch(/\.portal-node \.node-body[\s\S]*?flex-direction: column/)
    expect(css).toMatch(/\.portal-webview[\s\S]*?position: absolute/)
    expect(css).toMatch(/\.portal-webview[\s\S]*?top: 34px/)
    expect(css).toMatch(/\.portal-webview[\s\S]*?bottom: 0/)
  })
  it('does not rely on a percentage height calculated from the bar', () => {
    expect(css).not.toMatch(/\.portal-webview[^}]*height: calc\(100% - 34px\)/)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/portal-layout.test.ts`
Expected: FAIL — regra atual ainda usa `height: calc(100% - 34px)`.

- [ ] **Step 3: Fix the layout**

Substituir a regra `.portal-webview` por:
```css
.portal-node .node-body { display: flex; flex-direction: column; }
.portal-webview {
  position: absolute; left: 0; right: 0; top: 34px; bottom: 0;
  width: 100%; height: auto; border: 0; background: var(--surface-solid);
}
```
A barra continua no fluxo; o webview é ancorado nas bordas do `.node-body`, ignorando o tamanho intrínseco que o site muda durante uma pesquisa.

- [ ] **Step 4: Run test and typecheck**

Run: `npx vitest run tests/portal-layout.test.ts && npm run typecheck`
Expected: PASS e typecheck limpo.

- [ ] **Step 5: Commit**

`git add -A && git commit -m "fix: corrigir altura do webview do portal"`

---

### Task 6: Documentação, verificação final e ajustes visuais

**Files:**
- Modify: `README.md` (ou criar se ausente)
- Modify: `.superpowers/sdd/2026-11-26-demaestro-visual-redesign/progress.md`
- Tests: suíte completa

**Interfaces:**
- Consumes: todos os comandos e APIs anteriores.

- [ ] **Step 1: Documentar o uso do bus**

Escrever no README uma seção "Comunicação entre terminais e portais" com exemplos:
```
omaestri list
omaestri send TerminalB "olá"
omaestri send Portal1 "qual é o título da página?"
omaestri inbox --wait 10000
omaestri reply <id> "recebido"
```
E, para páginas web com origem permitida:
```
window.demaestro.send('oi', 'geral')
window.demaestro.onMessage((m) => console.log(m.text), 'geral')
window.demaestro.reply(m.id, 'resposta')
```
Mencionar `Ctrl+,` para configurações e que `allowedOrigins: ['*']` é o padrão.

- [ ] **Step 2: Rodar verificação completa**

Run: `npm run typecheck && npm test && npm run build:dir && npm run build`
Expected: typecheck 0 erros; testes verdes; builds exit 0 sem `IMPORT_IS_UNDEFINED` nem `EPERM` (parar processos Demaestro antes se necessário).

- [ ] **Step 3: Verificar visualmente claro e escuro**

Reiniciar o app com perfil limpo (`--user-data-dir` temporário, `--remote-debugging-port=9229`), capturar print com o script CDP existente para tema claro; trocar tema para escuro via `useSettings`/IPC no perfil de teste, capturar outra imagem. Comparar com as referências em `open-maestri/docs/images/` e corrigir se houver quebra de legibilidade. Delegar a leitura das imagens a subagente com visão, nunca ao modelo da sessão.

- [ ] **Step 4: Registrar decisões e fechar**

Atualizar o ledger SDD com rulings, comandos de verificação e caminhos das capturas. `git status --short` deve estar limpo. Commit final se houver ajustes.

- [ ] **Step 5: Reportar ao usuário**

Resumo em português com funcionalidades novas, comandos, verificação e commits. Sem menção a push/merge/redeploy.
