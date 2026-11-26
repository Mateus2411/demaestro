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

Use `omaestri <comando> --help` para ver as opções de cada comando.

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
