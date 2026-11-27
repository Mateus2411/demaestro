# Plano: Sync em nuvem, mobile e otimizações

**Spec:** `docs/superpowers/specs/2026-11-27-cloud-mobile-optimization.md`
**Branch:** `vault-dialogs-polish` (commits locais, sem push)
**Ordem:** Fase 1 → 2 → 3 → 4. Cada fase termina com testes + commit.

---

## Convenções

- Servidor em JavaScript `.mjs` (sem build, sem dependências novas) para funcionar com `node` e ser importável pelo Vitest.
- Testes novos ficam em `tests/` (vitest já configurado) para compartilhar a suíte.
- Todo teste novo é escrito **antes** da implementação (RED → GREEN).
- Textos de UI em português. Nenhum ID/rótulo existente é renomeado.
- Toolbar principal continua com exatamente 8 botões.

---

## Fase 1 — Servidor de nuvem

### T1.1 — Criptografia e tokens
- Arquivo: `server/crypto.mjs`
- API: `hashPassword(password, salt?) -> {salt, hash}`, `verifyPassword(password, salt, hash) -> boolean`, `randomToken() -> string`, `hashToken(token) -> string`.
- Usar `node:crypto` (`scryptSync`, `randomBytes`, `timingSafeEqual`).
- Teste: `tests/cloud-crypto.test.ts` — hash determinístico com salt, senha errada falha, token com 64 hex.

### T1.2 — Store atômico
- Arquivo: `server/store.mjs`
- API: `createStore(rootDir)`, com `readJSON(relPath, fallback)`, `writeJSON(relPath, value)` (escreve `.tmp` + `renameSync`), `accountDir(emailHash)`.
- Teste: `tests/cloud-store.test.ts` — leitura de arquivo inexistente retorna fallback; escrita atômica substitui conteúdo; diretório por conta é isolado.

### T1.3 — Barramento SSE
- Arquivo: `server/sse.mjs`
- API: `createHub()` com `subscribe(accountKey, res)`, `unsubscribe`, `publish(accountKey, event, data)`, `closeAll()`.
- Manter `res.write('event: ...\ndata: ...\n\n')`, heartbeat a 15 s, limpar conexões fechadas.
- Teste: `tests/cloud-sse.test.ts` — publish chega apenas aos assinantes da conta; closeAll encerra.

### T1.4 — Rotas HTTP
- Arquivo: `server/app.mjs`
- API: `createApp({ dataDir, origin })` → `{ server, close }`.
- Rotas: `GET /api/health`, `POST /api/register`, `POST /api/login`, `GET|PUT /api/workspace`, `GET|PUT /api/registry`, `GET|PUT /api/settings`, `GET /api/events`, `POST /api/message`, `POST /api/pty/input`, `POST /api/pty/output`.
- Auth via `Authorization: Bearer <token>`; token hashed consultado em `accounts.json`.
- Rate limit por IP (60 req/min), body limit 1 MB, CORS pela origem configurada.
- `PUT` grava `updatedAt` e `revision` monotônico por conta.
- Teste: `tests/cloud-server.test.ts` — register/login, token inválido 401, CRUD de workspace, SSE relay, pty input/output, limites.

### T1.5 — Entry point e deploy
- Arquivos: `server/index.mjs`, `server/README.md`, `server/Dockerfile`, `server/docker-compose.yml`, `server/.env.example`
- Env: `DEMAESTRO_PORT`, `DEMAESTRO_DATA_DIR`, `DEMAESTRO_ORIGIN`.
- README: como rodar local, como colar atrás de Caddy/Nginx com TLS, como configurar a URL no desktop.
- Teste: `tests/cloud-deploy.test.ts` — arquivos existem e contêm as variáveis esperadas.

**Commit:** `feat: adicionar servidor de nuvem com contas e sync`

---

## Fase 2 — Cliente desktop

### T2.1 — Settings de nuvem
- Arquivos: `src/shared/settings.ts`, `src/shared/types.ts`
- Campos: `cloudUrl: string`, `cloudEmail: string`, `cloudToken: string`.
- Defaults vazios; normalização preserva valores existentes.
- Teste: atualizar `tests/settings.test.ts`.

### T2.2 — CloudClient no main
- Arquivo: `src/main/cloud.ts`
- API: `class CloudClient` com `connect({url, token})`, `disconnect()`, `getState()`, `push(kind, value)`, `pull(kind)`, `publishPty(nodeId, data, direction)`, `onRemotePty(cb)`, `onStatus(cb)`.
- SSE via `http.get` + parser de linhas `event:`/`data:`; reconexão exponencial com jitter (máx. 30 s); fila de escrita offline.
- Teste: `tests/cloud-client.test.ts` — conecta, publica, recebe evento remoto, reconecta após falha, flush da fila.

### T2.3 — integração no main process
- Arquivos: `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/api.ts`
- Canais: `cloud:status`, `cloud:connect`, `cloud:disconnect`, `cloud:sync`, `cloud:pty-input`.
- `registerIpc` usa `cloud` singleton; `sendToRenderer('cloud:status', ...)`.
- `pty:data` → `cloud.publishPty(..., 'output')`; evento remoto `pty:input` → `pty.write`.
- `workspace:save` → `cloud.push('workspace', ws)` (não bloqueia save local).
- Teste: atualizar `tests/workspace-persistence.test.ts` + `tests/cloud-ipc.test.ts`.

### T2.4 — UI de conta
- Arquivos: `src/renderer/src/canvas/SettingsDialog.tsx`, `src/renderer/src/canvas/commands.ts`, `src/renderer/src/App.tsx`
- Painel "Nuvem" com e-mail, URL, conectar/desconectar, status (Conectado/Desconectado/PC offline).
- Comandos na paleta: `Nuvem: conectar`, `Nuvem: sincronizar agora`.
- Nenhum botão na toolbar principal.
- Teste: `tests/cloud-settings-ui.test.ts` — rótulos, comandos, estados.

**Commit:** `feat: conectar desktop a conta na nuvem`

---

## Fase 3 — PWA mobile

### T3.1 — scaffold
- Arquivos: `mobile/package.json`, `mobile/index.html`, `mobile/vite.config.ts`, `mobile/tsconfig.json`, `mobile/public/manifest.webmanifest`, `mobile/public/sw.js`, `mobile/public/icon.svg`
- `build:mobile` no `package.json` root (sem alterar `build` padrão).
- Teste: `tests/mobile-scaffold.test.ts` — manifest com `display: standalone`, SW registrado, ícone existe.

### T3.2 — API mobile
- Arquivo: `mobile/src/api.ts`
- `mobileApi.login(email, password)`, `listWorkspaces()`, `getWorkspace(id)`, `subscribe(events)`, `sendPtyInput(nodeId, data)`.
- SSE via `EventSource` do browser (nativo, sem deps).
- Teste: `tests/mobile-api.test.ts` — URLs e headers corretos, parse de eventos.

### T3.3 — Telas
- Arquivos: `mobile/src/main.tsx`, `mobile/src/App.tsx`, `mobile/src/styles.css`
- Telas: Login, Workspaces, Canvas (leitura + pan/zoom), Terminal remoto.
- Portais: cartão "Abrir no PC". Terminal mostra "PC offline" quando sem eventos.
- Responsivo 360–430 px, linguagem visual hairline/menta.
- Teste: `tests/mobile-ui.test.ts` — textos e estrutura das telas.

**Commit:** `feat: adicionar PWA mobile com login e terminal remoto`

---

## Fase 4 — Otimizações

### T4.1 — Tamanho
- Arquivo: `electron-builder.yml`
- `compression: maximum`, `electronLanguages: [en, pt-BR]`, `asarUnpack` com `**/node-pty/**/*.{node,dll,exe}`.
- Teste: `tests/packaging.test.ts` — config contém as chaves; build:dir produz app.asar menor que o baseline registrado.

### T4.2 — CPU/RAM
- Arquivos: `src/renderer/src/canvas/Connections.tsx`, `src/renderer/src/canvas/TerminalNode.tsx`, `src/main/index.ts`
- `Connections`: rAF só quando há conexões e o documento está visível.
- `TerminalNode`: descarregar `WebglAddon` fora da viewport via `IntersectionObserver`.
- `index.ts`: `sandbox: true`, `pty.killAll()` no `before-quit`, remover listeners de webview ao fechar.
- Testes: `tests/perf-guard.test.ts`, `tests/terminal-resource.test.ts`.

### T4.3 — Verificação final
- Rodar: `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build`.
- Medir `dist/Demaestro Setup 0.1.0.exe` e `dist/win-unpacked` antes/depois.
- `git diff --check`, `git status --short` vazio.
- Atualizar `docs/superpowers/specs/...md` com números medidos.

**Commit:** `perf: reduzir tamanho do instalador e consumo de memoria`

---

## Fase 5 — Canvas, automação por IA e detecção de agentes

### T5.1 — Scroll lateral com mouse
- Arquivo: `src/renderer/src/canvas/Canvas.tsx`
- `onWheel`:pan horizontal com `deltaX`; `shift + roda` pan horizontal; Ctrl continua zoom.
- Teste: `tests/canvas-wheel.test.ts`.

### T5.2 — Fluxos pela IA
- Arquivos: `src/main/flows.ts`, `src/renderer/src/canvas/commands.ts`, `cli/omaestri.mjs`
- Comando `flow <descrição>` e comando na paleta; descrição → lista de ações válidas.
- Testes: `tests/flow-builder.test.ts`, `tests/cli.test.ts`.

### T5.3 — Pacote de instruções (skill/MCP)
- Arquivos: `skills/demaestro/SKILL.md`, `skills/demaestro/manifest.json`
- Documentar comandos, canais IPC, formato de workspace e regras de segurança.
- Teste: `tests/demaestro-skill.test.ts`.

### T5.4 — Detecção de agentes
- Arquivos: `src/main/agents.ts`, `src/main/presets.ts`, `src/renderer/src/canvas/SettingsDialog.tsx`
- Detecção no PATH + locais comuns Windows, cache, timeout; presets marcados como disponíveis.
- Teste: `tests/agent-detection.test.ts`.

**Commit:** `feat: scroll lateral, fluxos por IA e deteccao de agentes`

---

## Fase 6 — Assinatura digital

### T6.1 — Configuração de assinatura
- Arquivo: `electron-builder.yml`; `win.certificateFile`/`win.certificatePassword` via env `CSC_*` (quando presentes).
- Teste: `tests/signing-config.test.ts` — config referencia `CSC_LINK` e não quebra builds sem certificado.

### T6.2 — Certificado autoassinado para teste
- Arquivo: `scripts/make-self-signed-cert.mjs` (gera `.pfx` local com `openssl`, somente desenvolvimento).
- Teste: `tests/signing-script.test.ts`.

### T6.3 — Documentação
- Arquivo: `docs/signing.md` — compra de OV/EV, assinatura, submissão SmartScreen/Virus Submission, aviso de que autoassinado não é confiável.
- Teste: `tests/signing-docs.test.ts`.

**Commit:** `docs: configurar assinatura digital e orientar submissao ao SmartScreen`

---

## Critérios de aceite finais

- [ ] Servidor sobe com `node server/index.mjs` e responde `/api/health`.
- [ ] Desktop conecta, sincroniza workspace e recebe input remoto de PTY.
- [ ] PWA instala na tela inicial, faz login e abre terminal remoto.
- [ ] Instalador menor que 129 MB.
- [ ] `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build` limpos.
- [ ] `git status --short` vazio.
- [ ] Nada pushed/mergeado/redeployado.
