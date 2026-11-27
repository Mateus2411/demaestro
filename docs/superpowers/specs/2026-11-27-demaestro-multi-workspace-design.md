# Demaestro — Múltiplos workspaces e configuração de abertura (design curto)

Data: 2026-11-27
Status: aprovado por delegação explícita do usuário ("configura isso ai", sem perguntas)

## Intenção

O usuário quer que, logo abaixo da pasta configurada em Configurações, apareça um gerenciador de workspaces: poder criar mais de um workspace, alternar entre eles e configurar o que abre em cada um. Hoje existe apenas `%APPDATA%/demaestro/workspace.json`, carregado e salvo como um único workspace, sem nomes múltiplos nem opção de inicialização.

## Goals

1. Listar workspaces salvos em Configurações, com nome, número de nós e indicador do ativo.
2. Criar, renomear, duplicar, excluir e ativar workspaces sem sair do diálogo.
3. Manter o workspace ativo carregado no canvas e salvo automaticamente como hoje.
4. Configurar, por workspace, se ele abre ao iniciar e quais nós são restaurados/iniciados.
5. Preservar o workspace antigo na primeira execução (migração de `workspace.json` para o registro).
6. Manter a CLI, os atalhos, o vault, a paleta, as camadas e a toolbar de 8 botões intactos.

## Non-goals

- Não criar uma árvore de diretórios de workspaces no estilo Obsidian.
- Não mudar `schemaVersion: 2` nem o formato dos nós do canvas.
- Não adicionar dependências, rede, push, merge ou redeploy.
- Não mudar o comportamento padrão de quem já tem um único workspace: ele continua sendo o primeiro da lista e ativo.

## Anti-goals

- Um seletor que esconde os outros workspaces e não permite criar.
- “Abrir ao iniciar” que na prática não muda nada.
- Perder o workspace atual ao migrar.

## Constraints

- Electron + React + TypeScript + Zustand + CSS puro; ícones SVG inline existentes.
- UI em português, `role`/`aria-label`, `Escape`.
- Persistência atômica com `.tmp` + rename, padrão já usado em `settings.ts` e `workspace.ts`.
- Apenas commits locais; verificação final: typecheck, testes, `build:dir`, `build`, `git status --short` vazio.

## Approaches

- **A) Vários arquivos soltos** — descartado: sem configuração de abertura e sem registro confiável.
- **B) Registro `workspaces.json` + metadados no settings** (escolhido): um arquivo com a lista de workspaces completos e um campo `activeWorkspaceId`; a API `workspace:load(id?)` e `workspace:save(ws)` passa a endereçar por id. Custo: mudanças em main/preload/renderer e testes de migração.
- **C) Árvore de pastas** — descartado: escopo maior que o pedido e repetiria o editor de vault.

## Decisions (minhas, por delegação)

- Novo arquivo `%APPDATA%/demaestro/workspaces.json` com `{ schemaVersion: 1, activeId: string, workspaces: Workspace[] }`.
- `AppSettings` ganha `startupWorkspaceId: string` (vazio = último ativo). Isso responde “qual workspace abrir”.
- Cada workspace ganha metadados de abertura fora do `Workspace` (para não mexer no schema v2): `openOnStart: boolean` e `startupNodeIds: string[]` no registro. Um único workspace é `openOnStart: true` por padrão.
- `Workspace` continua com `schemaVersion: 2`; nada muda em `nodes`, `connections` ou `viewport`.
- Na primeira carga, se `workspaces.json` não existir, o conteúdo atual de `workspace.json` vira o primeiro workspace, com `openOnStart: true` e todos os nós marcados.
- Ao ativar outro workspace, o renderer troca o estado pelo workspace escolhido; o autosave existente passa a gravar no id ativo.
- Terminais cujo id não esteja em `startupNodeIds` continuam visíveis, mas não criam PTY automaticamente; exibem um botão **Iniciar terminal**. Notas e portais continuam visíveis — `startupNodeIds` controla o que é “aberto” de fato.
- Excluir o último workspace cria um workspace vazio em seu lugar, para nunca deixar o app sem canvas.
- Não mexer na toolbar principal: o gerenciador fica somente em Configurações.

## What's left to the builder

- Plano com TDD, commits pequenos e verificação final completa.
- Nenhuma dúvida pendente para o usuário.
