# Demaestro — Editor de Nota do Vault (design curto)

Data: 2026-11-26
Status: aprovado por delegação explícita do usuário ("faz o que achar que fica legal, sem perguntar")

## Intenção

O usuário disse que as notas "ainda parecem bloco de notas": não mostram onde serão guardadas no vault, não deixam ver as pastas à esquerda e não oferecem o chat com IA à direita para criar o fluxo diretamente. Hoje essas peças existem, mas separadas: `VaultComposeDialog` tem um `<select>` de pastas e uma resposta única de IA; `PresetChatDialog` tem o chat; `NoteNode` edita com um `<textarea>` simples.

## Goals

1. Um único editor de nota com três colunas: **pastas do vault** à esquerda, **nota Markdown** ao centro, **chat com agente** à direita.
2. O centro sempre mostra o destino real: pasta, nome do arquivo e caminho completo do vault, antes de salvar.
3. “Editar selecionado” (F2? não — botão de editar) e duplo clique na nota abrem esse editor já carregados com o `vaultPath` da nota.
4. A árvore da esquerda mostra pastas **e arquivos** reais do vault; clicar em uma nota carrega seu conteúdo no editor; clicar em uma pasta escolhe o destino.
5. O chat da direita conversa com um terminal de agente usando o rascunho e a árvore como contexto, e permite aplicar a resposta ao rascunho com um clique.
6. Salvar grava o `.md`, cria/atualiza o nó do canvas e mantém o vínculo `vaultPath`.

## Non-goals

- Não transformar o nó do canvas numa janela de três colunas: o canvas continua com preview compacto.
- Não criar novo backend, MCP, plugin Obsidian ou dependência.
- Não mexer na toolbar principal de 8 botões, em PTY, CLI, portais, bus ou regras de sandbox.
- Não renomear nem remover `demaestro:open-vault-compose`; ele continua abrindo o editor em modo "nova nota".

## Anti-goals

- Um `<select>` de pastas escondido dentro de um diálogo pequeno.
- Chat que só devolve texto sem poder aplicá-lo à nota.
- Salvar sem dizer em qual arquivo do vault se está escrevendo.

## Constraints

- Electron + React + TypeScript + Zustand + CSS puro; ícones SVG inline existentes.
- UI em português; `role`, `aria-label`, foco e `Escape` funcionando.
- `isSafeVaultPath` continua sendo a única autoridade para caminhos relativos.
- Sem push/merge/redeploy; commits locais.
- Verificação final: typecheck, testes, `build:dir`, `build`, `git status --short` vazio.

## Approaches

- **A) Expandir o nó do canvas com três colunas** — descartado: node tem 480×320 px padrão e viraria uma bagunça ilegível.
- **B) Painéis laterais fixos no canvas quando uma nota é selecionada** — descartado: intrusivo e disputa espaço com minimapa/toolbar.
- **C) Editor em diálogo grande, reaproveitando o fluxo de "Nota no vault"** (escolhido) — resolve os três pontos sem alterar a toolbar; custo: mais estado no diálogo e testes novos.

## Decisions (minhas, por delegação)

- O arquivo `VaultComposeDialog.tsx` vira o editor completo; o componente continua se chamando `VaultComposeDialog` para não quebrar o evento existente.
- O estado do editor é local ao diálogo; nada novo é persistido além do próprio `.md`, do conteúdo do nó e do `vaultPath`.
- A árvore é derivada de `api.vaultList()` por uma função pura em `src/shared/obsidian.ts`, testada separadamente.
- O chat reaproveita `api.ask(target, prompt)`; a resposta não é publicada no bus (comportamento já definido para `ask`).
- Nota sem `vaultPath` pode ser salva no vault: o editor escolhe a pasta na árvore e passa a ter vínculo após salvar.
- Sem vault conectado, o editor ainda permite escrever, mas bloqueia salvar e mostra aviso com atalho para Configurações.

## What's left to the builder

- Plano com TDD, commits pequenos e verificação final completa. Nenhuma dúvida pendente para o usuário.
