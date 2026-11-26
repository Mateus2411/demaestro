# Especificação: bus local, configurações gerais e modo escuro

Data: 2026-11-26
Status: aprovado pela instrução do usuário ("não me peça nada, apenas faça")

## Objetivo

Acrescentar ao Demaestro três capacidades sem quebrar o visual já alinhado ao Maestri:

1. Um **bus local** pelo qual um terminal conversa com outro terminal, com um portal web e com canais nomeados.
2. Um **painel de configurações gerais** persistido em disco, no estilo do Maestri.
3. Um **modo escuro** completo, alternável no painel e por atalho.
4. Corrigir o **tamanho bugado do portal**: ao pesquisar dentro da página o webview encolhe e, ao aumentar o nó, aparece uma faixa branca abaixo como se a altura estivesse errada.

## Decisões

- Transporte escolhido: **bus local no processo principal**, reaproveitando o servidor HTTP autenticado do CLI. Sem WebSocket, sem dependências novas.
- O bus é em memória com limite de 500 mensagens; não é persistido no workspace (evita crescer `workspace.json`).
- Tema padrão continua `light` para preservar a paridade visual existente. `dark` e `system` são opções.
- Configurações ficam em `settings.json` no `userData`, com escrita atômica via `.tmp` + `rename`, igual ao workspace.
- Nenhuma funciôn existente é removida: `ask`, `say`, `check`, `note`, `portal`, `recall`, canvas, cordas, portais, PTY, autossave e atalhos continuam.
- A UI permanece em português. Somente o bridge injetado em páginas web usa nomes em inglês (`send`, `reply`, `onMessage`), por ser uma API pública.

## Modelo de dados

```ts
type ThemeMode = 'light' | 'dark' | 'system'

interface AppSettings {
  theme: ThemeMode
  showGrid: boolean
  terminalFontSize: number      // 10..20
  defaultPreset: PresetId
  busEnabled: boolean
  allowedOrigins: string[]      // origens permitidas a injetar/ouvir o bridge
  busReplyTimeout: number       // ms, 100..60000
}

interface BusMessage {
  id: string
  from: string                  // id do terminal/portal de origem ou 'cli'
  to: string                    // id do nó ou nome de canal
  channel?: string
  text: string
  ts: number
}
```

`DEFAULT_SETTINGS`: tema `light`, grid ligada, fonte 13, preset `shell`, bus ligado, `allowedOrigins: ['*']`, timeout 10000 ms.

## Configurações

- `src/shared/types.ts`: tipos `ThemeMode`, `AppSettings`, `BusMessage`, `DEFAULT_SETTINGS`, `DEFAULT_REPLY_TIMEOUT`.
- `src/main/settings.ts`: `loadSettings()`, `saveSettings()`, validação e normalização (intervalos, array de origens, preset conhecido). Arquivo ausente/inválido → defaults.
- IPC: `settings:load`, `settings:save`, `bus:preload` (URL `file://` do script do webview).
- Preload principal: `loadSettings`, `saveSettings`, `busPreload`, `busPublish`, `onBusMessage`.
- Renderer: `settings.ts` com store Zustand `useSettings`, `applyTheme()` aplicando `data-theme` no `<html>` e `color-scheme`; carregamento no `App` e persistência imediata a cada alteração.
- Painel `SettingsDialog.tsx`: modal acessível (`role="dialog"`, `aria-modal`, foco inicial, Esc fecha), seções Aparência (tema), Canvas (grid), Terminais (fonte e preset padrão), Comunicação (bus ligado, origens permitidas, timeout). Botão de engrenagem na sidebar; atalho `Ctrl+,` abre/fecha.

## Modo escuro

- Tokens em `:root[data-theme='dark']` e `@media (prefers-color-scheme: dark)` para `theme='system'`, com `data-theme='system'` no html.
- Sobrescrever também superfícies com branco fixo (sidebar, busca, card, pills, diálogos, notas, minimapa) via seletores específicos dentro do tema escuro.
- Terminal mantém o tema próprio existing (`terminalTheme`); o restante do app troca de paleta.
- Nenhuma dependência nova; transição curva de cor nos tokens.

## Bus local

- `src/main/messageBus.ts`: `publish(from, to, text, channel?)`, `reply(id, text)`, `inbox(to, limit?, since?)`, `get(id)`, `on('message')`, histórico limitado a 500 mensagens. Valida `to`/`text` não vazios.
- `CliBridge` recebe opcionalmente o bus e um getter de configurações (parâmetros novos com defaults, preservando os construtores dos testes atuais):
  - `send <alvo> <texto>`: resolve terminal por id/título/prefixo e escreve no PTY **e** publica no bus; resolve portal pelo `list` do renderer e publica endereçado ao portal; se nenhum nó casar, trata o alvo como canal.
  - `reply <id> <texto>`: localiza a mensagem pelo id e publica de volta ao remetente.
  - `inbox [--target id] [--lines n] [--wait ms]`: lê mensagens para `terminalId` (ou alvo explicitado), com espera opcional por nova mensagem (poll de 250 ms).
  - `busEnabled: false` → `send`/`reply`/`inbox` retornam erro explícito.
- CLI `omaestri.mjs`: adicionar os comandos `send`, `reply`, `inbox` ao parser, incluindo `--target`, `--lines`, `--wait`, `--json`.
- Webview:
  - Novo preload `src/preload/webview.ts` registrado como segundo entry no `electron.vite.config.ts`; expõe `window.demaestro = { send(text, channel?), reply(id, text), onMessage(cb), nodeId }` via `contextBridge`, usando `ipcRenderer.sendToHost('demaestro:send', ...)` e `ipcRenderer.on('demaestro:message', ...)`.
  - `PortalNode` passa `preload={busPreload}` ao `<webview>`, registra `portals.register` com `postMessage`, escuta `ipc-message`, publica no bus via IPC e entrega mensagens recebidas com `webview.send('demaestro:message', msg)`.
  - Origens: `bus:publish` no main valida a origem informada contra `allowedOrigins` (`*` libera todas); `PortalNode` também filtra entrega por origem. Sem bridge em páginas de origem não permitida (a página até chama, mas o host descarta).
- Terminal → web: `omaestri send <portal> <texto>` publica no bus e o renderer entrega ao webview. Web → terminal: `demaestro.send('Oi terminais', 'geral')` ou `demaestro.reply(id, 'resposta')`; o terminal lê com `omaestri inbox --wait 10000`.

## Fora de escopo

- Persistência do histórico do bus entre execuções.
- Criptografia de mensagens além da autenticação HTTP já existente.
- Execução de comandos arbitrários vindos da web (o bridge só transporta texto).
- Tradução dos textos de exemplo das capturas do Maestri.

## Critérios de aceite

- `npm run typecheck` sem erros.
- `npm test` verde, incluindo testes novos de settings, tema, bus, CLI e bridge web.
- `npm run build` e `npm run build:dir` exit 0, sem `IMPORT_IS_UNDEFINED`.
- Capturas manuais: tema claro segue igual ao Maestri; tema escuro legível em sidebar, toolbar, dock, diálogos e nós.
- Portal: após navegar/pesquisar e redimensionar o nó, o webview continua preenchendo o corpo do nó até a borda inferior, sem faixa branca.
- `omaestri send/reply/inbox` documentados em `README.md` ou `docs/`; nenhum push, merge ou redeploy.
