# Suporte a Obsidian — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Conectar um vault Obsidian ao Demaestro e usar suas notas Markdown no canvas e pelo CLI.

**Architecture:** O vault é um diretório Markdown; um serviço no processo principal faz leitura/escrita/busca com sandbox de caminho. O renderer liga notas do canvas a arquivos via `vaultPath` e expõe controles; o CLI fala com o `CliBridge`, que coordena arquivo e canvas.

**Tech Stack:** Electron IPC, React, TypeScript, Node `fs`/`path`, Vitest. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-11-26-demaestro-obsidian-design.md`

## Global Constraints

- Sem novas dependências; apenas módulos já presentes no projeto.
- UI em português; seguir padrões visuais e de acessibilidade existentes.
- Toolbar principal continua com exatamente 8 botões (`tests/toolbar-parity.test.ts`).
- Preservar canvas, PTY, CLI, notas, portais, cordas, autossave e atalhos existentes.
- Nenhum caminho relativo inseguro pode sair do vault; nada de `.obsidian/`.
- Commits apenas locais; sem push, merge ou redeploy.

## Review Focus

- Caminho `../segredo.md` ou absoluto vindo do CLI deve ser recusado — Task 2, teste de travessia em `tests/obsidian-vault.test.ts`.
- Título de nota com `:`/`*`/caracteres de controle deve virar nome de arquivo seguro — Task 1, teste em `tests/obsidian-shared.test.ts`.
- Vault não configurado ou caminho inexistente deve produzir erro claro, não exceção bruta — Task 2 (`status`) e Task 3 (`obsidian read` sem vault).
- Edição no canvas de nota vinculada deve gravar no `.md`, e "Sincronizar" deve trazer a versão do disco sem duplicar nota — Task 4 (`handleVault('update')`) e Task 5 (`NoteNode`/`ContextToolbar`).
- Abrir no Obsidian não pode executar comando externo arbitrário; só URL `obsidian://` montada a partir do root configurado — Task 2, teste com `openExternal` injetado.

---

### Task 1: Fundação compartilhada (tipos, settings, caminhos)

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/shared/settings.ts`
- Create: `src/shared/obsidian.ts`
- Test: `tests/obsidian-shared.test.ts`, `tests/settings.test.ts`

**Interfaces:**
- Consumes: `normalizeNodeTitle` de `src/shared/nodeNames.ts`.
- Produces:
  - `AppSettings.obsidianVaultPath: string` (default `''`).
  - `NoteNode.vaultPath?: string | null`.
  - `normalizeVaultPath(raw: unknown): string`
  - `vaultNotePath(rawTitle: string): string`
  - `isSafeVaultPath(raw: unknown): raw is string`
  - `titleFromVaultPath(relative: string): string`
  - `previewFromMarkdown(content: string): string`

- [ ] **Step 1: Escrever testes RED**

Em `tests/settings.test.ts`, atualizar o objeto exato de `DEFAULT_SETTINGS` para incluir `obsidianVaultPath: ''` e adicionar:
```ts
expect(normalizeSettings({ obsidianVaultPath: '  "C:\\Vault"  ' }).obsidianVaultPath).toBe('C:\\Vault')
expect(normalizeSettings({ obsidianVaultPath: 42 }).obsidianVaultPath).toBe('')
```
Em `tests/obsidian-shared.test.ts`, cobrir:
```ts
expect(normalizeVaultPath('  "C:\\Notas"  ')).toBe('C:\\Notas')
expect(vaultNotePath('Reunião: plano/A*B')).toBe('Reunião-plano-A-B.md')
expect(vaultNotePath('   ')).toBe('Nota.md')
expect(isSafeVaultPath('Projetos/Nota.md')).toBe(true)
for (const p of ['../Nota.md', '/etc/passwd', 'C:\\Vault\\Nota.md', '.obsidian/config.md', 'Nota.txt', 'a/../../b.md', '']) {
  expect(isSafeVaultPath(p)).toBe(false)
}
expect(titleFromVaultPath('Projetos/minha-nota.md')).toBe('minha nota')
expect(previewFromMarkdown('# Título\n\nTexto **importante**')).toBe('Título Texto importante')
```

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npx vitest run tests/obsidian-shared.test.ts tests/settings.test.ts`
Expected: FAIL (módulo/exportações ausentes e default de settings diferente).

- [ ] **Step 3: Implementar**

Em `types.ts`, adicionar o campo ao `AppSettings` e ao `DEFAULT_SETTINGS`, e `vaultPath?: string | null` ao `NoteNode`. Em `settings.ts`, normalizar com `normalizeVaultPath`. Em `obsidian.ts`, implementar as cinco funções: remover aspas/espaços; sanitizar título com `normalizeNodeTitle`, trocar `[<>:"/\\|?*\x00-\x1F]` por `-`, colapsar hífens, limitar a 80 caracteres e garantir `.md`; validar caminho relativo com barras `/`, sem `.`/`..`, sem `.obsidian`, sem drive/UNC/absolute/NUL.

- [ ] **Step 4: Rodar testes**

Run: `npx vitest run tests/obsidian-shared.test.ts tests/settings.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/shared/types.ts src/shared/settings.ts src/shared/obsidian.ts tests/obsidian-shared.test.ts tests/settings.test.ts docs/superpowers/specs/2026-11-26-demaestro-obsidian-design.md docs/superpowers/plans/2026-11-26-demaestro-obsidian.md
git commit -m "feat: base compartilhada do vault obsidian"
```

---

### Task 2: Serviço de vault no processo principal

**Files:**
- Create: `src/main/obsidian.ts`
- Test: `tests/obsidian-vault.test.ts`

**Interfaces:**
- Consumes: `isSafeVaultPath`, `vaultNotePath`, `titleFromVaultPath`, `previewFromMarkdown` (Task 1).
- Produces:
  - `ObsidianNote = { path: string; title: string; preview: string; modified: number }`
  - `ObsidianStatus = { connected: boolean; path: string; vault: boolean; noteCount: number }`
  - `new ObsidianVault(getRoot: () => string, openExternal?: (url: string) => void)`
  - `resolveRoot(raw: string): string | null`
  - `isVault(root: string): boolean`
  - `status(): ObsidianStatus`
  - `list(limit?: number): ObsidianNote[]`
  - `read(relative: string): string`
  - `write(relative: string, content: string): void`
  - `search(query: string, limit?: number): ObsidianNote[]`
  - `open(relative?: string): string`

- [ ] **Step 1: Escrever testes RED**

Em `tests/obsidian-vault.test.ts`, criar `tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'demaestro-vault-'))` no `beforeEach` e remover no `afterEach`. Cobrir:
```ts
const vault = new ObsidianVault(() => tmp, vi.fn())
expect(vault.resolveRoot(tmp)).toBe(path.resolve(tmp))
expect(vault.resolveRoot(path.join(tmp, 'nao-existe'))).toBeNull()
expect(vault.status()).toMatchObject({ connected: true, path: path.resolve(tmp), vault: false })
expect(() => vault.write('../fora.md', 'x')).toThrow(/vault/i)
expect(() => vault.read('/etc/passwd')).toThrow(/vault/i)
vault.write('Projetos/Nota.md', '# Nota\n\nconteúdo')
expect(vault.read('Projetos/Nota.md')).toContain('conteúdo')
expect(vault.list().map((n) => n.path)).toContain('Projetos/Nota.md')
expect(vault.search('conteúdo').map((n) => n.path)).toContain('Projetos/Nota.md')
const opened: string[] = []
const withOpen = new ObsidianVault(() => tmp, (url) => opened.push(url))
withOpen.open('Projetos/Nota.md')
expect(opened[0]).toMatch(/^obsidian:\/\/open\?vault=/)
expect(opened[0]).toContain('file=')
```
Adicionar `.obsidian/` ao tmp e verificar `status().vault === true` e que `list()` não inclui arquivos dentro dele.

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npx vitest run tests/obsidian-vault.test.ts`
Expected: FAIL (módulo ausente).

- [ ] **Step 3: Implementar `ObsidianVault`**

`resolveRoot` usa `fs.statSync` e aceita somente diretório existente, devolvendo `path.resolve`. `isVault` verifica `.obsidian` como diretório. Métodos de arquivo chamam uma mesma rotina privada `resolveInside(relative)`: exige `isSafeVaultPath`, `path.resolve(root, relative)` dentro do root e, se o arquivo existe, `fs.realpathSync` também dentro do root. `write` cria diretórios pais. `list`/`search` percorrem recursivamente, pulam diretórios que começam com `.` e limitam a 500/100 resultados. `open` monta `obsidian://open?vault=<basename do root>&file=<relativo>` (ou sem `file` quando aberto sem nota), chama `openExternal` e devolve a URL.

- [ ] **Step 4: Rodar testes**

Run: `npx vitest run tests/obsidian-vault.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/main/obsidian.ts tests/obsidian-vault.test.ts
git commit -m "feat: servico de vault obsidian no main"
```

---

### Task 3: CLI `omaestri obsidian` e CliBridge

**Files:**
- Modify: `cli/omaestri.mjs`
- Modify: `src/main/cliBridge.ts`
- Test: `tests/cli.test.ts`, `tests/cliBridge.test.ts`

**Interfaces:**
- Consumes: `ObsidianVault`, `vaultNotePath`, `isSafeVaultPath` (Tasks 1–2).
- Produces:
  - `CliBridge` aceita 7º argumento opcional `obsidian?: ObsidianVault`.
  - Comando `obsidian` com ações `status`, `connect`, `disconnect`, `list`, `read`, `create`, `write`, `search`, `open`, `import`.
  - `obsidian create` payload para renderer: `{ action: 'attach', payload: { path, title, content } }`.
  - `obsidian import` payload para renderer: `{ action: 'import', payload: { notes } }`.
  - `obsidian write` payload para renderer: `{ action: 'update', payload: { path, content } }`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/cli.test.ts`:
```ts
expect(parseArgv(['obsidian', 'status'])).toEqual({ command: 'obsidian', args: { action: 'status' } })
expect(parseArgv(['obsidian', 'create', 'Relatório', '--content', 'oi']).args)
  .toMatchObject({ action: 'create', title: 'Relatório', content: 'oi' })
expect(parseArgv(['obsidian', 'write', 'Notas/Relatório.md', '--append', 'linha']).args)
  .toMatchObject({ action: 'write', target: 'Notas/Relatório.md', append: 'linha' })
```
Em `tests/cliBridge.test.ts`, com `vault` fake (`status`, `resolveRoot`, `list`, `read`, `write`, `search`, `open` como `vi.fn()`), verificar:
```ts
const bridge = new CliBridge(makePty() as any, askRenderer, '1.0.0', undefined, undefined, undefined, vault as any)
expect((await bridge.handle(baseReq('obsidian', { action: 'status' }))).data).toEqual({ connected: true })
expect((await bridge.handle(baseReq('obsidian', { action: 'write', target: '../x.md', content: 'a' }))).ok).toBe(false)
const created = await bridge.handle(baseReq('obsidian', { action: 'create', title: 'Spec', content: 'texto' }))
expect(vault.write).toHaveBeenCalledWith('Spec.md', 'texto')
expect(askRenderer).toHaveBeenCalledWith('vault', {
  action: 'attach', terminalId: 'term-self', payload: { path: 'Spec.md', title: 'Spec', content: 'texto' }
})
```
Também testar `connect` inválido devolvendo erro e `read` sem vault devolvendo `obsidian indisponível`.

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npx vitest run tests/cli.test.ts tests/cliBridge.test.ts`
Expected: FAIL (parser não conhece `obsidian`; bridge não tem 7º argumento).

- [ ] **Step 3: Implementar**

No parser, adicionar `case 'obsidian'`: primeiro posicional é a ação; para `connect`, o próximo posicional é `path`; para `read`/`write`/`open`/`import`, o próximo é `target`; para `create`, o título vem do posicional ou `--title`; `content`/`append` já vêm das flags. Em `printResult`, tratar arrays de notas com `- caminho: título` e status com `Conectado: ...`. No `CliBridge`, guardar `obsidian` no construtor e implementar o `case 'obsidian'` conforme as interfaces; ações que mexem em config/canvas usam `askRenderer('vault', ...)`; ações de arquivo usam o serviço. Erros do serviço viram `{ ok: false, error: mensagem }`.

- [ ] **Step 4: Rodar testes**

Run: `npx vitest run tests/cli.test.ts tests/cliBridge.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add cli/omaestri.mjs src/main/cliBridge.ts tests/cli.test.ts tests/cliBridge.test.ts
git commit -m "feat: comandos obsidian no cli"
```

---

### Task 4: Ponte IPC, handler do renderer e ligação com o canvas

**Files:**
- Modify: `src/main/index.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/renderer/src/api.ts`
- Create: `src/renderer/src/cliHandlers/vault.ts`
- Modify: `src/renderer/src/App.tsx`
- Test: `tests/vault-handler.test.ts`, `tests/toolbar-parity.test.ts`

**Interfaces:**
- Consumes: `ObsidianVault` (Task 2), `handleVault` (definido aqui), `useSettings`/`useWorkspace`.
- Produces:
  - Bridge: `vaultPick(): Promise<string | null>`, `vaultStatus()`, `vaultList()`, `vaultRead(path)`, `vaultWrite(path, content)`, `vaultSearch(query)`, `vaultOpen(path?)`.
  - `VaultHandlerCtx = { store: StoreState; setSettings(patch: Partial<AppSettings>): void }`
  - `handleVault(action, payload, ctx): Promise<any>` com ações `connect`, `disconnect`, `attach`, `import`, `update`.

- [ ] **Step 1: Escrever testes RED**

Em `tests/vault-handler.test.ts`, com um store falso que exponha `workspace`, `addNode` e `updateNode`, e `setSettings = vi.fn()`:
```ts
await handleVault('connect', { path: 'C:\\Notas' }, ctx)
expect(setSettings).toHaveBeenCalledWith({ obsidianVaultPath: 'C:\\Notas' })
await handleVault('attach', { path: 'Spec.md', title: 'Spec', content: 'oi' }, ctx)
expect(ctx.store.addNode).toHaveBeenCalledWith(expect.objectContaining({ type: 'note', vaultPath: 'Spec.md', title: 'Spec' }))
await handleVault('update', { path: 'Spec.md', content: 'novo' }, ctx)
expect(ctx.store.updateNode).toHaveBeenCalledWith('note-1', { content: 'novo' })
```
Também verificar que `import` não cria nota duplicada quando já existe `vaultPath` igual.

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npx vitest run tests/vault-handler.test.ts`
Expected: FAIL (handler ausente).

- [ ] **Step 3: Implementar**

No `main/index.ts`, importar `dialog` e `ObsidianVault`, instanciar com `() => settings.obsidianVaultPath` e `shell.openExternal`, registrar IPCs `vault:pick` (seletor de diretório), `vault:status`, `vault:list`, `vault:read`, `vault:write`, `vault:search`, `vault:open`; passar o serviço como 7º argumento do `CliBridge`. No preload e `api.ts`, expor os sete métodos. No handler, `connect`/`disconnect` atualizam settings; `attach`/`import` criam `NoteNode` com `frame` padrão e `vaultPath`; `update` acha notas pelo `vaultPath`. No `App.tsx`, despachar `action === 'vault'` para `handleVault` com `useSettings.getState().setSettings`.

- [ ] **Step 4: Rodar testes**

Run: `npx vitest run tests/vault-handler.test.ts tests/toolbar-parity.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/main/index.ts src/preload/index.ts src/renderer/src/api.ts src/renderer/src/cliHandlers/vault.ts src/renderer/src/App.tsx tests/vault-handler.test.ts
git commit -m "feat: ponte obsidian entre main e renderer"
```

---

### Task 5: Interface, documentação e verificação final

**Files:**
- Modify: `src/renderer/src/canvas/SettingsDialog.tsx`
- Modify: `src/renderer/src/canvas/ContextToolbar.tsx`
- Modify: `src/renderer/src/canvas/NoteNode.tsx`
- Modify: `README.md`
- Test: `tests/obsidian-ui.test.ts`, `tests/settings-dialog.test.ts`, `tests/toolbar-parity.test.ts`

**Interfaces:**
- Consumes: bridge `vault*` (Task 4), `handleVault('update')` (Task 4).
- Produces: nenhuma interface pública nova.

- [ ] **Step 1: Escrever testes RED**

Em `tests/obsidian-ui.test.ts`, usando leitura de arquivo como nos testes de renomeação, verificar:
```ts
expect(settingsDialog).toContain('Escolher vault…')
expect(settingsDialog).toContain('settings-vault-path')
expect(settingsDialog).toContain('api.vaultPick()')
expect(contextToolbar).toContain('Abrir no Obsidian')
expect(contextToolbar).toContain('Sincronizar nota')
expect(noteNode).toContain('api.vaultWrite(note.vaultPath')
```
Em `tests/settings-dialog.test.ts`, incluir `'Obsidian'` e `'Escolher vault…'` na lista de rótulos esperados.

- [ ] **Step 2: Rodar testes e confirmar falha**

Run: `npx vitest run tests/obsidian-ui.test.ts tests/settings-dialog.test.ts tests/toolbar-parity.test.ts`
Expected: FAIL (controles ausentes).

- [ ] **Step 3: Implementar UI e docs**

`SettingsDialog`: nova seção "Obsidian" com `id="settings-vault-path"`, caminho vindo de `settings.obsidianVaultPath`, botão "Escolher vault…" chamando `api.vaultPick()` e `setSettings`, status de `api.vaultStatus()` quando aberto e botão "Abrir vault" chamando `api.vaultOpen()`. `ContextToolbar`: para nota com `vaultPath`, botões "Abrir no Obsidian" (`api.vaultOpen`) e "Sincronizar nota" (`api.vaultRead` + `updateNode`). `NoteNode`: ao montar nota vinculada, ler arquivo e atualizar conteúdo se diferente; ao editar, gravar com debounce de 500 ms via `api.vaultWrite(note.vaultPath, ...)`. No README, documentar conexão, comandos `omaestri obsidian ...`, botões e que notas vinculadas são arquivos `.md` reais.

- [ ] **Step 4: Rodar testes e typecheck**

Run: `npx vitest run tests/obsidian-ui.test.ts tests/settings-dialog.test.ts tests/toolbar-parity.test.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Verificação final**

Run (com log em `C:\Users\keila\AppData\Local\Temp\opencode\demaestro-obsidian-final-verify.log`):
```powershell
$log = "C:\Users\keila\AppData\Local\Temp\opencode\demaestro-obsidian-final-verify.log"
& { npm run typecheck; npm test; npm run build:dir; npm run build } *>&1 | Tee-Object -FilePath $log
Select-String -Path $log -Pattern 'IMPORT_IS_UNDEFINED','EPERM','ERROR','Failed'
```
Expected: sem correspondências; todos os testes verdes.

- [ ] **Step 6: Commit**

```bash
git add src/renderer/src/canvas/SettingsDialog.tsx src/renderer/src/canvas/ContextToolbar.tsx src/renderer/src/canvas/NoteNode.tsx README.md tests/obsidian-ui.test.ts tests/settings-dialog.test.ts
git commit -m "feat: interface do obsidian"
```
