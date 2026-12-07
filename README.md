# Demaestro

[![CI](https://github.com/Mateus2411/demaestro/actions/workflows/ci.yml/badge.svg)](https://github.com/Mateus2411/demaestro/actions/workflows/ci.yml)
[![Licença: GPL-3.0-or-later](https://img.shields.io/badge/licen%C3%A7a-GPL--3.0--or--later-blue.svg)](LICENSE)
[![Plataforma: Windows](https://img.shields.io/badge/plataforma-Windows%2010%2F11%20x64-0078D6.svg)](#requisitos)
[![Node.js 24+](https://img.shields.io/badge/node-24%2B-339933.svg)](#requisitos)

Workspace espacial para agentes de IA no Windows: um canvas infinito onde terminais, notas e portais web vivem lado a lado, conectados por cordas e controlados por um CLI local.

![Demaestro - workspace espacial para agentes de IA](Imagem-Principal.png)

**Comece aqui:** abra o **Guia de primeiros passos** dentro do app (ícone **?** na
barra lateral, `Ctrl+P` ou Configurações → Ajuda) ou leia o
[guia passo a passo com imagens](TUTORIAL.md).

## Instalação

Baixe o instalador mais recente na página de
[releases](https://github.com/Mateus2411/demaestro/releases) e execute o `.exe`.
O app verifica atualizações automaticamente e também em
**Configurações → Atualizações** (`Ctrl+,`), ou pelo comando `omaestri update`.

Por padrão, a checagem consulta a API do último release no GitHub e lê o
manifesto `latest.json` publicado nele, sem exigir conta ou servidor de nuvem
configurado. O campo **URL de atualização**
nas configurações permite apontar para outro servidor; deixe em branco para usar
o padrão. O download só aceita artefatos cujo SHA-256 e tamanho conferem com o
manifesto, e a instalação é concluída na próxima abertura do app.

> O instalador ainda não é assinado digitalmente. Na primeira execução, o
> SmartScreen pode pedir confirmação em **Mais informações → Executar assim mesmo**.

## Requisitos

- Windows 10/11 x64
- Node.js 24+
- Para agentes: CLI do agente desejado instalado e no PATH (Claude Code, Codex, Gemini CLI, OpenCode)

## Desenvolvimento

```powershell
npm install
npm run dev
```

| Comando | O que faz |
| --- | --- |
| `npm run typecheck` | Verifica os projetos TypeScript (Node e Web) |
| `npm test` | Roda a suíte do Vitest |
| `npm run build` | Gera o instalador NSIS em `dist/` |
| `npm run build:dir` | Gera o app descompactado em `dist/win-unpacked/` |
| `npm run build:mobile` | Gera a PWA mobile |
| `npm run publish:release` | Publica um instalador no servidor de releases local |
| `npm run publish:github` | Sobe `latest.json` com SHA-256 para a release do GitHub |

> Se `npm ci` falhar ao recompilar o `node-pty`, use `npm install`. Para rodar
> apenas tipos e testes, `npm install --ignore-scripts` é suficiente.

Dentro de qualquer terminal do Demaestro, o comando `omaestri` está no PATH:

```powershell
omaestri list
omaestri ask "Codex" "analise este projeto"
omaestri check "Codex"
omaestri interrupt "Codex"
omaestri rename "Codex" "Orquestrador"
omaestri note create "Spec" --stack Design --content "texto"
omaestri portal create https://example.com --title "Docs"
```

`ask` espera o terminal ficar idle e devolve o que apareceu nele — inclusive uma resposta escrita com `cat`/`echo`. Essa resposta também é publicada no bus com `from` = terminal consultado e `to` = quem chamou, então `omaestri inbox` no terminal principal a encontra. Se o alvo estiver preso num spinner/loop, `ask` devolve um erro dizendo que está ocupado: use `omaestri interrupt <terminal>` (Ctrl+C) para liberar e reenvie, ou `omaestri ask <terminal> "texto" --interrupt` para interromper e perguntar num único comando.

Use `omaestri <comando> --help` para ver as opções de cada comando. `Ctrl+,` abre/fecha as configurações gerais (tema, grade, fonte do terminal, preset padrão, bus, origens permitidas, timeout de resposta e controle de portais).

## Nomes/papéis das janelas

Cada janela (terminal, nota ou portal) tem um nome, usado por `list`, `ask`, `send`, `check` e `interrupt`. Renomeie com duplo clique no título, com `F2`, com o ícone "Renomear" na barra de contexto ou pelo CLI:

```powershell
omaestri rename "Terminal antigo" "Orquestrador"
omaestri rename --target 475d --title "Searcher"
omaestri rename "Revisor"   # dentro de um terminal: renomeia a si mesmo
omaestri rename "@me" "Coletor"
```

O alvo aceita id, nome, prefixo e case-insensitive; nomes ambíguos geram erro. O campo de nome sugere papéis como `Orquestrador`, `Searcher`, `Pesquisador`, `Executor`, `Revisor` e `Coletor`, mas aceita qualquer texto de até 80 caracteres. Depois de renomear, o novo nome já funciona como alvo dos outros comandos.

## Comunicação entre terminais e portais

O bus local entrega mensagens entre terminais do canvas, portais web e o CLI. O alvo pode ser o nome/id de um terminal, o nome/id de um portal ou um canal livre.

```powershell
omaestri list
omaestri send "TerminalB" "olá"
omaestri send "Portal1" "qual é o título da página?"
omaestri inbox "TerminalB"
omaestri inbox "TerminalB" --wait 10000
omaestri reply <id> "recebido"
```

Em uma página web aberta em um portal com origem permitida:

```js
window.demaestro.send('oi', 'geral')
const parar = window.demaestro.onMessage((m) => console.log(m.text), 'geral')
window.demaestro.reply(m.id, 'resposta')
parar() // remove a inscrição no canal
```

As origens permitidas são configuradas em Configurações (`Ctrl+,`), uma por linha. O padrão é `allowedOrigins: ['*']`, que aceita qualquer origem; use uma lista explícita como `https://exemplo.com` para restringir. Portais locais `file://` têm origem `null`; com uma allowlist explícita, inclua `null` na lista. O bus pode ser desativado em Configurações. `omaestri inbox` espera até o timeout configurado em Configurações (padrão 10 s); `--wait` sobrescreve esse valor. Inscrições e publicações de origens não permitidas são descartadas.

## Controle de portais pelo terminal

Um agente em um terminal pode inspecionar e manipular um portal aberto no canvas, em tempo real, com `omaestri page`. O alvo aceita id, nome/título ou prefixo, como `omaestri send`.

```powershell
omaestri page list
omaestri page snapshot "Docs"
omaestri page find "Docs" "preço"
omaestri page click "Docs" "button.confirmar"
omaestri page fill "Docs" "#busca" "termo"
omaestri page press "Docs" "#busca" Enter
```

`snapshot` devolve título, URL, texto visível e listas de botões, links, campos e formulários; `find` devolve até 100 correspondências com seletor estável; `click`, `fill` e `press` devolvem o estado logo após a ação. Use `--json` para saída estruturada. `fill` usa o setter nativo e dispara eventos de `input`/`change`, funcionando em campos controlados por React/Vue. `press ... Enter` submete o formulário quando possível; `press ... Space` (ou `press ... " "`) insere um espaço real em campos editáveis — inclusive terminais web dentro de portais — e ativa botões.

As ações são pré-definidas — o terminal nunca envia código JavaScript arbitrário. A origem atual do webview é validada a cada comando contra `allowedOrigins` (com allowlist explícita, inclua `null` para páginas `file://`). `Ctrl+,` controla `Permitir controle de portais` e `Timeout de ação` (500–30000 ms, padrão 5 s). O timeout encerra a espera do CLI, mas não interrompe uma ação já enviada à página. A v1 enxerga apenas o frame principal; iframes não são percorridos.

## Notas Obsidian

O Demaestro pode usar um vault Obsidian como fonte de notas Markdown reais — sem plugin, sem MCP e sem nuvem: o vault é um diretório `.md` no disco.

Em Configurações (`Ctrl+,`), seção **Obsidian**, use **Escolher vault…** para apontar a pasta. O caminho é salvo em `obsidianVaultPath` no `settings.json`; **Abrir vault** abre o app Obsidian via `obsidian://` quando ele está instalado.

```powershell
omaestri obsidian status
omaestri obsidian connect "C:\Notas"
omaestri obsidian list
omaestri obsidian read "Projetos/Nota.md"
omaestri obsidian search "palavra"
omaestri obsidian create "Relatório" --content "texto"
omaestri obsidian write "Projetos/Relatório.md" --append "linha"
omaestri obsidian open "Projetos/Nota.md"
omaestri obsidian import
omaestri obsidian disconnect
```

`create` e `import` também criam notas no canvas com `vaultPath`; `write` atualiza a nota vinculada. Notas vinculadas carregam o `.md` ao abrir e gravam edições no arquivo após 500 ms de inatividade, inclusive quando a edição vem do editor. **Sincronizar nota** na barra de contexto traz a versão do disco e **Abrir no Obsidian** abre o arquivo no app. Caminhos são sempre relativos ao vault: `..`, absolutos, UNC e `.obsidian/` são recusados. Uma pasta comum de Markdown também funciona; o diretório `.obsidian/` só é necessário para o app reconhecer o vault.

Sem vault selecionado, Configurações, o composer e as notas vinculadas mostram avisos explícitos; os comandos CLI respondem com "Nenhum vault selecionado" e o comando para conectar.

O dock flutuante do canvas traz **Nota no vault** e **Chat de preset**:

- **Nota no vault**: abre o **editor de nota do vault**, um espaço de três colunas. À esquerda, a árvore mostra pastas e arquivos `.md` reais: clique numa pasta para escolher o destino ou numa nota para carregá-la. Ao centro, o título, o conteúdo Markdown e a prévia ficam acompanhados do **destino completo**, incluindo o caminho do vault e o nome do arquivo, antes de salvar. À direita, o **IA Fluxo** conversa com um terminal seu: o prompt leva a árvore de pastas, o destino e o rascunho; **Aplicar resposta** cola a sugestão no rascunho. **Criar nota no vault** grava o `.md` e abre a nota no canvas já vinculada ao arquivo.
- **Explorador da vault**: abre a árvore de pastas reais (inclusive vazias) com busca por notas. Clique numa nota para carregar o Markdown, edite no local e use **Salvar alterações** para gravar no `.md` ou **Abrir no Obsidian** para abrir o arquivo no app externo.
- **Chat de preset**: conversa com um agente para montar um preset no formato Objetivo / Comando / Prompt inicial / Critérios. A resposta pode virar nota do vault e um preset existente pode ser aplicado como padrão.

O botão **Editar selecionado** e o duplo clique no preview de uma nota abrem esse mesmo editor já com o `.md` da nota carregado — não há mais um bloco de notas solto no canvas. **Salvar nota no vault** mantém o `vaultPath`, atualiza o nó e grava o arquivo; notas vinculadas continuam apontando para o mesmo `.md` depois de salvar e recarregar o `workspace.json`.

O preview das notas entende `#` a `####`, listas, tarefas, citações, blocos de código, linhas horizontais, negrito, itálico e `código`.

## Camadas e paleta de comandos

O ícone de **Camadas** na dock inferior direita abre um painel com os nós em ordem de `z` (frente primeiro). Clique em um nó para selecioná-lo; use **↑** para trazer para frente e **↓** para enviar para trás. `Esc` fecha o painel.

O ícone de painel no canto superior direito da sidebar esconde a sidebar; um botão no canto superior esquerdo a traz de volta. O comando **Sidebar** na paleta faz o mesmo.

`Ctrl+P` (ou `Cmd+P`) abre a paleta de comandos, uma janela flutuante central com busca instantânea, categorias e comandos recentes. Digite para filtrar, use `↑`/`↓` para navegar, `Tab` para trocar de categoria, `Enter` para executar e `Esc` para fechar. A paleta encontra ações e configurações do app; os eventos continuam sendo os mesmos da toolbar — nenhum botão novo foi adicionado à toolbar principal.

## Atalhos do canvas

- Scroll: pan; Ctrl/Win + scroll: zoom no cursor
- Botão do meio ou Espaço + arrastar: pan
- Clique em um nó: selecionar; modo Conectar + clique em outro nó: criar corda
- Delete: remover nó selecionado; Ctrl+0: resetar zoom
- Ctrl+P / Cmd+P: abrir ou fechar a paleta de comandos

As cordas entre nós usam um solver Verlet leve: leve queda, amortecimento e pontas presas às bordas. Ao arrastar um nó, a corda balança a partir da posição atual em vez de reiniciar.

## Arquitetura

- `src/main`: PTYs (node-pty/ConPTY), servidor HTTP local, bridge do CLI, persistência atômica
- `src/preload`: API limitada via `contextBridge`
- `src/renderer`: canvas React, xterm, webview, store Zustand
- `cli`: CLI Node puro (`omaestri.mjs`) e shim Windows

O workspace ativo é salvo em `%APPDATA%/demaestro/workspace.json` com `schemaVersion: 2`. O registro de workspaces fica em `%APPDATA%/demaestro/workspaces.json` (`schemaVersion: 1`): cada entrada guarda o `Workspace` completo, se ele abre ao iniciar (`openOnStart`) e quais nós devem ser abertos (`startupNodeIds`). O arquivo antigo é migrado automaticamente para o registro na primeira execução.

Em Configurações (`Ctrl+,`), a seção **Workspaces** fica logo abaixo de **Obsidian**: crie, renomeie, duplique, exclua e ative workspaces. O clique direito sobre um item abre um menu com **Abrir workspace**, **Criar novo workspace**, **Renomear…**, **Duplicar**, **Excluir** e **Abrir ao iniciar**; na área vazia da lista, o menu oferece **Criar novo workspace**. Marque **Abrir ao iniciar** no workspace desejado — o id escolhido também é gravado em `startupWorkspaceId` no `settings.json` — e use as caixas em **O que abrir neste workspace** para escolher os nós que devem ser carregados. Terminais fora dessa seleção aparecem no canvas, mas só criam a sessão PTY quando **Iniciar terminal** é clicado; o workspace alternado carrega nós e conexões do registro sem misturar estados.

## Contribuindo

Contribuições são bem-vindas! Leia o [CONTRIBUTING.md](CONTRIBUTING.md) para o
ambiente, os comandos, o padrão de commits (DCO com `git commit -s`) e o fluxo de
pull request. Ao participar, você concorda com o
[Código de Conduta](CODE_OF_CONDUCT.md).

Para falhas de segurança, siga o [SECURITY.md](SECURITY.md) e não abra issue
pública.

As mudanças relevantes ficam no [CHANGELOG.md](CHANGELOG.md).

## Licença

GPL-3.0-or-later. Ver [`LICENSE`](LICENSE) e [`NOTICE`](NOTICE).
