# Spec: Sync em nuvem com conta, cliente mobile e otimizações

**Data:** 2026-11-27
**Decisão do usuário:** "Nuvem com conta" (acesso de qualquer lugar, com login).
**Objetivo:** PC e celular compartilharem o mesmo workspace; instalador e consumo de memória menores.

**Requisitos adicionais do usuário (2026-11-27, mesma sessão):**
5. Scroll horizontal do canvas também com mouse (hoje só touchpad).
6. Criação de fluxos e nós pela IA **dentro do Demaestro**, por CLI ou por comando interno, com um pacote de instruções (skill/MCP) para a IA saber operar o app.
7. Detecção automática das IAs instaladas no PC (Codex, OpenCode, Gemini, Antigravity, Claude etc.) para melhorar presets e experiência.
8. Assinatura digital do executável para reduzir avisos do Windows Defender/SmartScreen.

### 8. Assinatura digital (limite real)
- **Não é possível criar aqui uma chave que o Windows confie.** Confiança do SmartScreen exige certificado de Code Signing **OV/EV comprado de autoridade (CA)** e, no caso de EV, token de hardware; a identidade do publisher é validada pela CA. Certificado autoassinado **não** remove o aviso "Editor desconhecido" e pode ser considerado suspeito.
- O que será entregue:
  - Configuração de assinatura no `electron-builder.yml` usando `sign`/`certificateFile` com variáveis de ambiente (`CSC_LINK`, `CSC_KEY_PASSWORD`, `CSC_NAME`).
  - Script `scripts/make-self-signed-cert.mjs` **apenas para teste local** (gera `.pfx` autoassinado; documentado como não confiável para distribuição).
  - `docs/signing.md`: como comprar certificado OV/EV, como assinar, como enviar o arquivo para o **Microsoft Defender SmartScreen Submission** e como submeter à **Microsoft Virus Submission** para reduzir falsos positivos.
  - README observando que o instalador atual não é assinado e que o aviso é esperado até a assinatura + submissão.
- Fora deste escopo: comprar certificado, pagar, usar token de hardware ou enviar arquivo à Microsoft (dependem de conta/credenciais do usuário).

## Contexto

O Demaestro hoje é um app Electron desktop:

- Renderer 100% acoplado a `window.demaestro` (IPC). Não existe localStorage, backend, sync, WebSocket nem conta.
- `src/main/server.ts` é um HTTP local (`127.0.0.1`, porta efêmera) **somente para o CLI**, com token e body limit de 1 MB.
- Persistência em arquivos atômicos em `app.getPath('userData')`: `workspace.json`, `workspaces.json`, `settings.json`.
- PTY nativo (`node-pty` + ConPTY) e portais (`<webview>`) só existem no desktop.
- Build (baseline anterior): instalador NSIS ~129 MB, 55 locales (~51 MB), `node-pty` desempacotado com `.iobj/.ipdb` (~16 MB). O `win-unpacked` real medido depois das otimizações é ~353 MB (a estimativa inicial de ~250 MB estava subestimada).

## Restrições honestas (fora do escopo de código)

1. **Hospedagem pública não pode ser criada aqui.** Não há credencial de provedor, domínio ou orçamento. O que será entregue: servidor self-hostable, script de deploy local, `Dockerfile`, e URL configurável no app. Publicar em um provedor é passo do usuário.
2. **Celular é cliente remoto.** Não roda PTY/ConPTY nem webview. Para terminal/portal funcionarem no celular, o PC precisa estar com o Demaestro aberto e conectado à nuvem.
3. **Sem novas dependências de runtime no desktop** além do necessário no servidor. O servidor usará apenas módulos Node nativos (`http`, `crypto`, `fs`); canal servidor→cliente via **SSE** (Server-Sent Events) para evitar dependência de WebSocket e funcionar atrás de proxies/mobile.
4. **Nada é pushed, mergeado ou redeployado.** Commits apenas locais na branch `vault-dialogs-polish`.

## Subsystems (planos separados)

O trabalho é dividido em quatro planos independentes, cada um entregando software testável:

1. **Servidor de nuvem** (`server/`) — contas, tokens, workspace por conta, relay de presença/barramento, deploy.
2. **Cliente desktop** — adaptador de sync no main process, painel de conta, PTY remoto via relay.
3. **PWA mobile** (`mobile/`) — instalável na tela inicial, login, visão do canvas, terminal remoto.
4. **Otimizações** — tamanho do instalador, RAM/CPU e "instalador leve".

## Metas por subsistema

### 1. Servidor de nuvem (`server/`)

- HTTP Node puro, porta configurável (`DEMAESTRO_PORT`, default 8787).
- **Contas:** registro e login com e-mail + senha. Senha hashed com `scrypt` (salt aleatório). Tokens de sessão aleatórios (`randomBytes(32)`), armazenados hashed.
- **Workspaces:** `GET/PUT /api/workspace`, `GET/PUT /api/registry`, `GET/PUT /api/settings`, escopados por conta. Conflito por `updatedAt`: última escrita ganha; manter `revision` monotônico.
- **Presença/barramento:** `GET /api/events` (SSE) e `POST /api/message` para relay entre dispositivos da mesma conta. Heartbeat e limpeza de conexões mortas.
- **Terminal remoto:** `POST /api/pty/input` e `GET /api/events` (evento `pty:data`) — o PC publica saída; o celular envia entrada. Sessões identificadas por `nodeId`.
- **Persistência:** diretório de dados configurável (`DEMAESTRO_DATA_DIR`), arquivos JSON atômicos (`.tmp` + rename), mesmo padrão do desktop.
- **Segurança:** CORS restrito à origem configurada, body limit, rate limit simples por IP, token em header `Authorization: Bearer`. Nunca aceitar `nodeIntegration` remoto.
- **Deploy:** `server/package.json` com start, `Dockerfile`, `docker-compose.yml`, `scripts/deploy-cloud.mjs` (gera `.env` e instruções). README com passo a passo.
- **Testes:** `tests/cloud-server.test.ts` cobrindo register/login, token, CRUD de workspace, SSE, relay, limites e persistência atômica.

### 2. Cliente desktop

- Novo `src/main/cloud.ts`: `CloudClient` com `connect(url, token)`, `pushWorkspace`, `pullWorkspace`, `subscribeSSE`, `publishPtyInput`, `relayPtyData`.
- Reconexão exponencial com jitter; fila de escrita offline; sem bloquear o save local (nuvem é espelho, não autoridade de disco).
- Settings: `cloudUrl`, `cloudEmail`, `cloudToken` em `AppSettings` (normalização/defaults em `shared/settings.ts`).
- UI: pequeno painel de conta no `SettingsDialog` (e-mail, URL, conectar/desconectar, status). Nenhum botão novo na toolbar principal ( continua com 8 botões).
- Comandos na paleta: **Nuvem: conectar**, **Nuvem: sincronizar agora** (sem novo botão na toolbar).
- Main process passa a: no save de workspace, publicar para nuvem; no evento `pty:data`, publicar para nuvem; no `pty:input` vindo da nuvem, chamar `pty.write`.
- Testes: `tests/cloud-client.test.ts` (reconexão, fila, mapeamento de eventos) e atualização de `tests/workspace-persistence.test.ts`.

### 3. PWA mobile (`mobile/`)

- Vite + React + TypeScript (mesmas versões do root, sem dependências novas de runtime além das já existentes).
- `manifest.webmanifest` + service worker mínimo → "Adicionar à tela inicial" no celular.
- Telas: **Login**, **Workspaces**, **Canvas (somente leitura + pan/zoom)**, **Terminal remoto**.
- Canvas reusa os tipos de `@shared/types` e um renderizador leve de nós (sem xterm/webview no bundle mobile).
- Terminal remoto: lista de terminais do workspace, visualização do buffer via SSE, campo de input via `POST /api/pty/input`.
- Portais no mobile: cartão com "Abrir no PC" (não tentar renderizar webview).
- UI em português, responsiva para 360–430 px, com a mesma linguagem visual hairline/menta do desktop.
- Testes: `tests/mobile-app.test.ts` (estrutura, manifest, rotas e textos preservados).

### 4. Otimizações

**Tamanho**
- `electron-builder.yml`: `compression: maximum`, `electronLanguages: [en, pt-BR]`, `asar.smartUnpack: false` + `asarUnpack` restrito a `**/node-pty/**/*.{node,dll,exe}`.
- Remover `@xterm/addon-webgl`? **Não remover**: é opcional com fallback e melhora performance. Em vez disso, carregar sob demanda (IntersectionObserver).
- Meta: instalador < 90 MB e unpacked < 180 MB. **Resultado medido (27/11/2026, limpo):** instalador 115,3 MB (antes 129 MB, −10,6%); `win-unpacked` 352,9 MB (o total não caiu porque os arquivos saíram de `app.asar.unpacked` e entraram em `app.asar`, mas `app.asar.unpacked` caiu de 25,2 MB para 8,7 MB); locales de 55 para 3 (1,8 MB). A meta < 90 MB **não foi atingida**: o piso é o binário do Electron 45 (`Demaestro.exe` sozinho com ~239 MB); reduções maiores exigiriam trocar de runtime ou remover funcionalidade.

**RAM/CPU**
- `Connections.tsx`: guardar `requestAnimationFrame` quando não há conexões ou quando o canvas não está visível.
- `TerminalNode.tsx`: manter lazy (já existe), desmontar `WebglAddon` quando o nó sai da viewport (IntersectionObserver).
- `sandbox: true` no `BrowserWindow` (preload não usa Node) — testar.
- `src/main/index.ts`: `app.commandLine.appendSwitch('js-flags', '--max-old-space-size=...')`? **Não**: limitar memória pode causar crash. Em vez disso, remover listeners órfãos ao fechar janela e chamar `pty.killAll()`.
- Documentar os 4 processos: main, renderer, GPU, utility (~7 MB) são esperados; portais e shells somam processos. Meta: reduzir RSS total em ~20–30% sem remover funcionalidade.

**Instalador leve**
- Manter o NSIS atual (completo) e gerar um segundo artefato `Demaestro Lite` sem locales e sem WebGL no bundle? **Não**: isso duplicaria manutenção. Em vez disso, o próprio instalador principal fica menor com as otimizações acima.
- Para o celular, o "instalador" é o PWA (Add to Home Screen).

### 5. Canvas — scroll lateral com mouse
- `Canvas.tsx`: `onWheel` traduz `deltaX` do mouse em pan horizontal; mantém `shift + roda` como alternativa e não quebra zoom com Ctrl.
- Não interferir no zoom do touchpad (já existe).
- Teste: `tests/canvas-wheel.test.ts`.

### 6. Automação por IA (fluxos + pacote de instruções)
- `src/main/flows.ts`: criador de fluxos a partir de uma descrição em linguagem natural, usando os comandos internos já existentes (`demaestro:create-terminal`, `create-note`, `open-portal`, etc.).
- Expor via CLI (`cli/omaestri.mjs`: `flow <descrição>`) e via paleta (**Fluxo: criar a partir de descrição**).
- Pacote de instruções em `skills/demaestro/SKILL.md` + `skills/demaestro/manifest.json`: comandos, canais IPC, formato de workspace e regras de segurança para a IA operar o app.
- Teste: `tests/flow-builder.test.ts`, `tests/demaestro-skill.test.ts`.

### 7. Detecção de agentes no PC
- `src/main/agents.ts`: detecta executáveis de Codex, OpenCode, Gemini, Claude Code, Antigravity e outros no PATH (e locais comuns no Windows), com cache e timeout curto.
- Integrar em `presets.ts` (marcar presets disponíveis) e no SettingsDialog ("Agentes detectados").
- Teste: `tests/agent-detection.test.ts`.

## Fora de escopo

- Renderização de portais/webview no celular.
- Sync de vault/Obsidian por nuvem (o vault continua no PC; celular lê via relay se o PC estiver online).
- Hospedagem, domínio, TLS público e conta de provedor.
- Autenticação federada (Google/GitHub).

## Critérios de aceite

- `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build` limpos no root.
- `npm test` dentro de `server/` e `mobile/` se aplicável.
- Instalador gerado menor que o anterior, com mesmo conjunto de funções.
- `git status --short` vazio ao final de cada plano.
- Nenhum push/merge/redeploy.

## Riscos

- **Segurança de conta:** senha e token precisam ser hashed; TLS é responsabilidade do deploy (documentar proxy reverso).
- **Conflito de sync:** última escrita ganha pode perder edição simultânea; documentar e ser explícito no UI.
- **PC desligado:** terminal remoto simplesmente não responde; UI precisa mostrar "PC offline".
- **Tamanho do PWA:** reutilizar tipos shared sem trazer xterm/webview para o bundle mobile.
