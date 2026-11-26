# Demaestro — Port Windows do Maestri (design)

Data: 2026-11-26
Status: aguardando aprovação

## Intenção

Ter no Windows um app próprio, igual em espírito ao Maestri: um canvas espacial infinito onde terminais de agentes de IA, notas e navegadores vivem lado a lado, conectados por cordas, conversando entre si por um CLI local — sem o usuário fazer papel de intermediário.

Referências:
- Maestri 0.31.12 instalado (Electron) — referência de comportamento observado.
- open-maestri (GPL v3, Swift/macOS) — referência de arquitetura, modelo de dados (`workspace.json` schemaVersion 2) e protocolo do CLI (HTTP em 127.0.0.1).

## Objetivos

1. Canvas infinito com pan/zoom, arrastar, redimensionar, snap e minimapa.
2. Nós de terminal com PTY real (ConPTY), presets de agente e status running/idle.
3. Conexões entre nós com física de corda (catenária + mola), animadas.
4. Nós de portal: navegador embutido controlável por CLI (navigate, snapshot, click, fill, info).
5. CLI `omaestri` injetado nos terminais: `list`, `ask`, `check`, `note`, `portal`.
6. Persistência em `workspace.json` (schemaVersion 2), autosave e restauração.
7. Abrir no Windows com `npm run dev` e empacotar com `npm run build`.

## Não-objetivos (MVP)

Floors/git worktrees, routines, SSH, computer-use, portais Android, Maestro Chat, sync em nuvem, auto-update, assinatura de código.

## Anti-objetivos

- Não copiar código ou assets do Maestri proprietário; só comportamento observado.
- Não exigir conta, nuvem ou telemetria.
- Não ser um wrapper de terminal: o canvas e a comunicação entre agentes são o produto.

## Stack

- Electron + electron-vite + React 19 + TypeScript.
- Zustand para estado do workspace.
- `node-pty` (ConPTY no Windows) + `@xterm/xterm` (fit, webgl).
- `<webview>` do Electron para portais (precisa escalar junto com o zoom do canvas).
- Servidor HTTP local (127.0.0.1, porta efêmera) no main + CLI em Node com shim `.cmd`.
- electron-builder para NSIS.

## Arquitetura

```
main/            janela, PTY manager, HTTP /cli, persistência, portal bridge
preload/         contextBridge (API tipada, sem nodeIntegration)
renderer/        canvas, nós, cordas, toolbar, minimapa, painéis
cli/             omaestri (Node) + omaestri.cmd injetado no PATH do terminal
shared/          tipos do workspace, schema, canais IPC
```

Fluxo: renderer cria nó → IPC → main cria PTY/webview → output volta por IPC → xterm. CLI → HTTP POST /cli → handler → ação no main/renderer → resposta JSON.

Identidade: cada terminal recebe `MAESTRI_TERMINAL_ID` e `MAESTRI_PORT` no ambiente; o CLI usa isso para saber quem fala.

## Modelo de dados (compatível)

`workspace.json` com `schemaVersion: 2`, `nodes[]` (id, type, frame `[[x,y],[w,h]]`, zIndex, content), `connections[]`, `viewport`. Migração v1→v2 prevista.

## Riscos

- `<webview>` é desencorajado pelo Electron, mas é o único que escala com o canvas; isolado por padrão.
- ConPTY no Windows exige cuidado com resize e encoding (UTF-8).
- Cordas com física podem custar CPU; simulação só para conexões visíveis, com damping.
- GPL v3: por derivar de open-maestri, o projeto nasce GPL v3 com NOTICE de crédito.

## Decisões tomadas

- Nome do produto: **Demaestro** (trocável).
- Electron em vez de Tauri: paridade com o app real e PTY/webview maduros.
- Notas entram no MVP em versão mínima porque o CLI `note` depende delas.
- Sem framework de canvas (React Flow/Konva): canvas próprio para controlar cordas, zoom e webview.

## Critério de aceite do MVP

1. `npm run dev` abre a janela no Windows.
2. Criar 2 terminais, digitar neles, arrastar e conectar.
3. `omaestri list` dentro de um terminal lista os dois.
4. `omaestri ask "B" "responda OK"` entrega e retorna a resposta.
5. Criar portal, navegar e tirar snapshot pela CLI.
6. Fechar e reabrir restaura o workspace.
