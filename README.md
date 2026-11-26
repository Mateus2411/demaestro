# Demaestro

Workspace espacial para agentes de IA no Windows: um canvas infinito onde terminais, notas e portais web vivem lado a lado, conectados por cordas e controlados por um CLI local.

## Requisitos

- Windows 10/11 x64
- Node.js 24+
- Para agentes: CLI do agente desejado instalado e no PATH (Claude Code, Codex, Gemini CLI, OpenCode)

## Uso

```powershell
npm install
npm run dev
```

Para gerar o instalador NSIS:

```powershell
npm run build
```

Dentro de qualquer terminal do Demaestro, o comando `omaestri` está no PATH:

```powershell
omaestri list
omaestri ask "Codex" "analise este projeto"
omaestri check "Codex"
omaestri note create "Spec" --stack Design --content "texto"
omaestri portal create https://example.com --title "Docs"
```

Use `omaestri <comando> --help` para ver as opções de cada comando. `Ctrl+,` abre/fecha as configurações gerais (tema, grade, fonte do terminal, preset padrão, bus, origens permitidas e timeout de resposta).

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

## Atalhos do canvas

- Scroll: pan; Ctrl/Win + scroll: zoom no cursor
- Botão do meio ou Espaço + arrastar: pan
- Clique em um nó: selecionar; modo Conectar + clique em outro nó: criar corda
- Delete: remover nó selecionado; Ctrl+0: resetar zoom

## Arquitetura

- `src/main`: PTYs (node-pty/ConPTY), servidor HTTP local, bridge do CLI, persistência atômica
- `src/preload`: API limitada via `contextBridge`
- `src/renderer`: canvas React, xterm, webview, store Zustand
- `cli`: CLI Node puro (`omaestri.mjs`) e shim Windows

O workspace é salvo em `%APPDATA%/demaestro/workspace.json` com `schemaVersion: 2`.

## Licença

GPL-3.0-or-later. Ver `LICENSE` e `NOTICE`.
