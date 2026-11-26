# Demaestro MVP — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um workspace espacial Windows onde terminais de agentes, notas e navegadores vivem num canvas infinito, conectados por cordas, conversando por um CLI local.

**Architecture:** Electron com três processos: main (PTY, HTTP `/cli`, persistência, bridge de portais), preload (contextBridge tipado) e renderer (canvas React + xterm + webview). O renderer é dono do workspace; o main é dono dos PTYs e do servidor. Comandos do CLI entram por HTTP no main, que responde direto (ask/check) ou delega ao renderer (list/note/portal) por request/response com `requestId`.

**Tech Stack:** Electron 33+, electron-vite, React 19, TypeScript, Zustand, node-pty, @xterm/xterm (+fit, webgl), vitest, electron-builder.

**Spec:** `docs/superpowers/specs/2026-11-26-demaestro-design.md`

## Global Constraints

- Windows 10/11, x64. `npm run dev` abre a janela; `npm run build` gera instalador NSIS.
- Licença GPL-3.0-or-later; NOTICE creditando open-maestri (https://github.com/zlh-428/open-maestri).
- Sem `nodeIntegration` no renderer; toda API por `contextBridge`.
- Servidor HTTP apenas em `127.0.0.1`, porta efêmera, token por sessão.
- `workspace.json` com `schemaVersion: 2` em `app.getPath('userData')`.
- Nenhum código ou asset copiado do Maestri proprietário.

## Review Focus

- Terminal com agente interativo (TUI) precisa de PTY real e resize correto; pipe simples quebra.
- Zoom do canvas não pode desalinhar o `<webview>` do portal nem o cursor do xterm.
- `ask` deve devolver a resposta do agente, não o eco do prompt; silêncio curto não é resposta completa.
- CLI fora de um terminal do app (sem env) deve falhar com mensagem clara, não travar.
- Autosave não pode corromper `workspace.json` se o app fechar no meio da escrita (write atômico).

---

### Task 1: Scaffold Electron + janela

**Files:** `package.json`, `electron.vite.config.ts`, `tsconfig*.json`, `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/index.html`, `src/renderer/src/main.tsx`, `src/renderer/src/App.tsx`, `src/renderer/src/styles.css`

**Interfaces:**
- Produces: janela 1440×900, `window.demaestro` no preload, `npm run dev` funcional.

- [ ] Criar `package.json` com scripts `dev`, `build`, `test`, `typecheck`, `postinstall` (electron-builder install-app-deps).
- [ ] Configurar electron-vite (main/preload/renderer), `webviewTag: true`, `contextIsolation: true`, `nodeIntegration: false`.
- [ ] Preload expõe `window.demaestro = { invoke, on, platform }` tipado.
- [ ] `npm install` e `npm run dev`; verificar janela escura com "Demaestro".
- [ ] Commit: `chore: scaffold electron app`.

### Task 2: Modelo, store e persistência

**Files:** `src/shared/types.ts`, `src/shared/protocol.ts`, `src/renderer/src/store.ts`, `src/main/workspace.ts`, `src/main/ipc.ts`

**Interfaces:**
- Produces: `Workspace`, `CanvasNode` (terminal|note|portal), `Connection`; `useWorkspace` (Zustand) com `addNode`, `updateNode`, `removeNode`, `addConnection`, `setViewport`; IPC `workspace:load`, `workspace:save`; gravação atômica (`tmp` + rename).

- [ ] Teste vitest: `createEmptyWorkspace()` tem `schemaVersion: 2`, arrays vazios e viewport `{x:0,y:0,zoom:1}`.
- [ ] Teste vitest: `migrate()` aceita v1 e devolve v2.
- [ ] Implementar tipos e migração em `shared/types.ts`.
- [ ] Implementar load/save atômico em `main/workspace.ts`; carregar antes de criar a janela.
- [ ] Store com autosave debounce 800ms e `beforeunload` flush.
- [ ] Commit: `feat: workspace model and persistence`.

### Task 3: Canvas infinito

**Files:** `src/renderer/src/canvas/Canvas.tsx`, `NodeShell.tsx`, `geometry.ts`, `Minimap.tsx`, `Toolbar.tsx`, `src/renderer/src/styles.css`

**Interfaces:**
- Produces: `worldFromScreen(point, viewport)`, `snapFrame(frame, others, grid)`, `Canvas` com pan (scroll/space/middle), zoom no cursor (ctrl/⌘+scroll, 0.2–2.5), seleção, drag, resize por 4 cantos, snap 8px + bordas, minimapa.

- [ ] Teste vitest: `worldFromScreen({x:100,y:50},{x:-200,y:-100,zoom:2}) === {x:150,y:75}`.
- [ ] Teste vitest: `snapFrame` alinha à grade e à borda vizinha dentro de 6px.
- [ ] Implementar geometria e testes.
- [ ] Implementar Canvas com transform `translate/scale`, grid de pontos e handlers.
- [ ] NodeShell: header arrastável, handles de resize, foco/z-order.
- [ ] Toolbar (criar terminal/nota/portal, modo conectar) e minimapa.
- [ ] Verificar manualmente pan/zoom/drag/resize; commit: `feat: infinite canvas`.

### Task 4: Terminais PTY

**Files:** `src/main/pty.ts`, `src/main/presets.ts`, `src/renderer/src/canvas/TerminalNode.tsx`, `src/renderer/src/canvas/NewTerminalDialog.tsx`

**Interfaces:**
- Produces: `PtyManager.create({id,preset,cwd,cols,rows})`, `write`, `resize`, `kill`, buffers por id; IPC `pty:*`; evento `pty:data`, `pty:exit`, `pty:status`.

- [ ] Teste vitest: `stripAnsi` e `tailBuffer` (últimas N linhas, sem escapes).
- [ ] Implementar `PtyManager` com node-pty; shell `pwsh`/`powershell`; presets escrevem o comando do agente após spawn.
- [ ] Injetar env `MAESTRI_TERMINAL_ID`, `MAESTRI_PORT`, `MAESTRI_TOKEN`, PATH do CLI.
- [ ] TerminalNode com xterm, fit addon, webgl opcional, resize observer e status running/idle por atividade.
- [ ] Verificar: abrir terminal, rodar `echo ok`, redimensionar nó.
- [ ] Commit: `feat: pty terminal nodes`.

### Task 5: Cordas

**Files:** `src/renderer/src/canvas/Connections.tsx`, `rope.ts`

**Interfaces:**
- Produces: `createRope(from, to, segments)`, `stepRope(rope, dt)`, `ropePath(points)`; conexão criada no modo conectar clicando em dois nós.

- [ ] Teste vitest: `ropePath` começa no primeiro e termina no último ponto; `stepRope` mantém comprimentos dentro de 1% após 60 passos.
- [ ] Implementar Verlet (gravidade, damping, 3 iterações de constraint).
- [ ] Render SVG com atualização por ref (sem re-render React a 60fps), âncoras nas bordas mais próximas.
- [ ] Verificar visualmente duas cordas entre três nós; commit: `feat: rope connections`.

### Task 6: Servidor local + CLI

**Files:** `src/main/server.ts`, `src/main/cliBridge.ts`, `src/main/buffers.ts`, `cli/omaestri.mjs`, `cli/omaestri.cmd`, `src/shared/protocol.ts`

**Interfaces:**
- Produces: `POST /cli` `{token, terminalId, command, args}` → `{ok, data|error}`; comandos `list`, `ask`, `check`, `note *`, `portal *`, `version`; `waitForIdle(id, quietMs, timeoutMs)`.

- [ ] Teste vitest: parser de argumentos do CLI (`ask "B" "oi"` → `{command:'ask', args:{target:'B', prompt:'oi'}}`).
- [ ] Implementar servidor com token, body limit 1MB, 127.0.0.1.
- [ ] Implementar `ask` (escreve prompt + Enter, espera silêncio 900ms ou 120s, devolve delta) e `check` (tail 200 linhas).
- [ ] CLI Node com `--help`, leitura de env, timeout e erros claros; shim `.cmd`.
- [ ] Verificar: dois terminais, `omaestri list` e `omaestri ask`.
- [ ] Commit: `feat: local cli bridge`.

### Task 7: Notas

**Files:** `src/renderer/src/canvas/NoteNode.tsx`, handlers `note.*` no renderer

**Interfaces:**
- Produces: nó nota com textarea Markdown e preview alternável; `note create/read/write/edit/stack/delete` via bridge.

- [ ] Implementar NoteNode (edição + preview simples) e criação pela toolbar.
- [ ] Implementar handlers `note.*` no renderer com resposta `{name, content}`.
- [ ] Verificar: `omaestri note write "Spec" "..."` reflete no canvas e `note read` devolve.
- [ ] Commit: `feat: note nodes and note cli`.

### Task 8: Portais

**Files:** `src/renderer/src/canvas/PortalNode.tsx`, `src/main/portalBridge.ts`, handlers `portal.*`

**Interfaces:**
- Produces: `<webview>` com barra de URL; comandos `navigate`, `info`, `snapshot`, `click`, `fill`, `evaluate`, `screenshot`, `reload`, `back`.

- [ ] Implementar PortalNode com webview isolado e barra de URL.
- [ ] Implementar snapshot de acessibilidade com refs `@eN` persistidos em `data-demaestro-ref`.
- [ ] Implementar click/fill/evaluate/screenshot via `executeJavaScript`/`capturePage`.
- [ ] Verificar: portal em example.com, snapshot, click em link, screenshot salvo.
- [ ] Commit: `feat: portal webview nodes`.

### Task 9: Polimento e empacotamento

**Files:** `electron-builder.yml`, `NOTICE`, `LICENSE`, `README.md`

- [ ] Tema escuro consistente, atalhos (Ctrl+N terminal, Delete remove nó, Ctrl+0 reset zoom), empty state.
- [ ] `npm run typecheck` e `npm test` verdes.
- [ ] `npm run build` gera instalador; abrir e repetir o critério de aceite do spec.
- [ ] Commit: `chore: packaging and docs`.
