# Design — controle de portal pelo terminal (Demaestro)

Data: 2026-11-26  
Status: aguardando aprovação

## Intenção

Um agente rodando dentro de um terminal do canvas deve conseguir olhar e manipular, em tempo real, um portal aberto ao lado dele: descobrir o que está na página, procurar texto, clicar em elementos e preencher campos, recebendo o resultado de cada ação imediatamente. Hoje o bus só transporta texto; o preload do webview expõe `send`, `reply` e `onMessage`, sem leitura de DOM nem ações.

O parceiro escolheu explicitamente o controle direto do webview pelo processo principal (opção 2), em vez de um bridge dentro da página ou automação externa.

## Objetivos

- `omaestri page ...` funciona de qualquer terminal com token, sem ferramenta externa.
- O agente consegue: listar portais, tirar um resumo estruturado da página, buscar termos, clicar um seletor, preencher um campo e pressionar Enter.
- Cada comando executa contra o DOM vivo e devolve resultado no mesmo instante; o loop olhar → agir → olhar de novo funciona sem espera extra.
- Toda ação respeita a allowlist de origens já existente e pode ser desligada nas configurações.

## Não-objetivos

- Não stream de mutações automáticas da página em segundo plano na v1; o agente consulta o estado quando precisa.
- Não `eval` arbitrário de JavaScript vindo do terminal.
- Não Playwright, Puppeteer, CDP externo ou nova dependência.
- Não controle de abas do navegador do usuário fora dos portais do Demaestro.
- Não travessia de iframes na v1: ações enxergam apenas o frame principal. Iframes cross-origin são inalcançáveis sem CDP externo, que está fora de escopo; iframes same-origin podem entrar numa versão posterior.
- Não quebra do bus de mensagens atual: `send`, `reply` e `inbox` continuam como estão.

## Anti-objetivos

- Uma página web conseguir se auto-habilitar ou chamar esses comandos: a API de controle fica só no processo principal, atrás do servidor HTTP autenticado por token, e não é exposta ao preload do webview.
- Um comando com origem `''`/`null` ser aceito por padrão quando a allowlist for explícita: a regra fail-closed de `src/shared/origins.ts` vale aqui também.

## Restrições

- Electron com `contextIsolation`, `nodeIntegration: false` e `webviewTag: true`.
- Servidor CLI local já autenticado com token e variáveis `MAESTRI_*` injetadas no PTY.
- Configurações persistidas em `settings.json` no `userData`, normalizadas por `normalizeSettings`.
- Testes em Vitest, tipagem em `tsc`, builds `electron-vite` + `electron-builder`.
- Sem novas dependências; UI em português, ícones SVG inline, CSS puro.

## Abordagens consideradas

1. **Bridge dentro da página** — comandos pelo bus, preload executa `querySelector`/`click`. Barato e reusa o allowlist, mas só enxerga o contexto da página e exigiria novo protocolo de comandos no preload. Foi preterido pelo parceiro.
2. **Controle direto do webview pelo main** — `webContents.executeJavaScript` com ações pré-compiladas. Escolhido: enxerga o DOM real, devolve resultado estruturado e não depende de script da página ter sido carregado. Custo: precisa de um mapa portal → `webContents` e validação rigorosa de origem/ações.
3. **Playwright/CDP externo** — mais poderoso, porém traz dependência nova e sai do modelo Demaestro. Descartado.

## Decisões de implementação

### Comandos

```
omaestri page list
omaestri page snapshot <portal> [--selector <css>] [--max <chars>]
omaestri page find <portal> <termo> [--selector <css>] [--max <n>]
omaestri page click <portal> <seletor> [--index <n>]
omaestri page fill <portal> <seletor> <texto>
omaestri page press <portal> <seletor> Enter
```

- `list` reusa os dados de `omaestri list`, filtrando portais.
- `snapshot` devolve `title`, `url`, `heading`, texto visível e lista resumida de `buttons`, `links`, `inputs`, `forms` dentro do seletor opcional.
- `find` devolve até `max` correspondências com `tag`, `text` e um seletor estável gerado no próprio script.
- `click`, `fill` e `press` devolvem o estado pós-ação (URL/title e trecho ao redor do alvo).
- `--json` mantém a saída estruturada para o agente; sem `--json`, saída legível em português.
- O `<portal>` aceita id, nome/título, prefixo de id/nome e capitalização diferente, usando o mesmo `resolveTarget` de `omaestri send` no `CliBridge`, sobre `askRenderer('list')`. Ambiguidade retorna erro em português.
- `fill` usa o setter nativo de `HTMLInputElement`/`HTMLTextAreaElement`/`HTMLSelectElement` e dispara `InputEvent` de `input` e `change` com `bubbles: true`; para `contenteditable`, troca o `textContent` e dispara `input`. `press ... Enter` dispara `keydown`/`keypress`/`keyup` e chama `form.requestSubmit()` quando há formulário, senão clica o primeiro botão de submit. Isso é necessário para inputs controlados por React/Vue responderem e para o `snapshot` seguinte refletir a mudança.

### Arquitetura

- `src/shared/pageActions.ts`: tipos das ações, validação pura, limites e construção dos snippets de JavaScript. Nada de Electron aqui, para ser testável.
- `src/main/pageController.ts`: guarda `portalId -> webContentsId`, resolve `webContents.fromId`, valida origem com `originAllowed`, executa `executeJavaScript` com timeout e normaliza o resultado. `userGesture: true` apenas em ações de escrita.
- `src/main/index.ts`: handlers IPC `page:attach` e `page:detach`; injeta `PageController` no `CliBridge`. `page:attach` valida que `webContents.fromId` existe, que `getType() === 'webview'` e que `contents.hostWebContents === mainWindow.webContents` (identidade do objeto, não só id); qualquer outro id é recusado antes de entrar no mapa.
- `src/main/cliBridge.ts`: novo caso `page`, chamando `pageController.run(...)`; erros voltam como `CliResponse` com mensagem em português.
- `src/renderer/src/canvas/PortalNode.tsx`: no `dom-ready`, chama `api.pageAttach(portal.id, webview.getWebContentsId())`; ao desmontar, `api.pageDetach(portal.id)`.
- `src/preload/index.ts` e `src/renderer/src/api.ts`: expõem apenas `pageAttach`/`pageDetach`. O preload do webview **não** muda.
- `cli/omaestri.mjs`: parser do subcomando `page` e impressão legível/JSON.

### Configurações

- `pageControlEnabled: boolean`, padrão `true`.
- `pageActionTimeout: number`, padrão `5000`, limitado a 500–30000 ms.
- Ambos entram em `AppSettings`, `DEFAULT_SETTINGS`, `normalizeSettings`, no diálogo `Ctrl+,` e no README.
- Regra de origem: usar a mesma `allowedOrigins`. Para `file://`, é necessário incluir `null` explicitamente, como no bus.

### Segurança

- Nenhuma ação recebe código JS do chamador; apenas seletor CSS, termo, texto e índice validados.
- O renderer não pode nomear arbitrariamente a própria janela como portal: o id de `webContents` só é aceito se pertencer a um `<webview>` hospedado pela janela principal.
- Limites: seletor até 500 chars, texto até 10000 chars, snapshot até 20000 chars, até 100 resultados.
- Origem revalidada a cada comando com a URL atual do `webContents`, não no attach.
- Se `pageControlEnabled` for falso ou a origem não permitida, o comando falha antes de executar script.
- `click`/`fill`/`press` usam `userGesture: true`; leituras não.

### Testes

- `tests/pageActions.test.ts`: validação e construção dos scripts, limites, normalização de resultado.
- `tests/pageController.test.ts`: attach/detach, origem permitida/negada, timeout, `userGesture` só em escrita, erro quando portal não existe.
- `tests/cli.test.ts`: parsing e saída do `page`.
- `tests/portal-page-attach.test.ts`: chamada de attach no `dom-ready` e detach na desmontagem (teste de comportamento, não string).
- Verificação final: `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build`, auditoria CDP em portal real com `snapshot`/`click`.

## Delegado ao construtor

- Nomes exatos das funções internas e arquivos de teste além dos listados.
- Texto preciso dos rótulos no diálogo de configurações, desde que em português.
- Ordem das tasks no plano e granularidade dos commits.
