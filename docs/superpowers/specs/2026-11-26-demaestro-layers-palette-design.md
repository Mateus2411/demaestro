# Demaestro — Camadas, Paleta e Persistência do Vault (design curto)

Data: 2026-11-26
Status: aprovado por delegação explícita do usuário ("faz o que achar que fica legal, sem perguntar")

## Intenção

O usuário não sabia o que era o ícone **Camadas** porque ele nunca foi desenvolvido. Aproveitar o ícone existente para entregar uma feature real, somar uma forma rápida de disparar ações sem quebrar a toolbar de 8 botões e corrigir um bug de persistência que faz notas do vault perderem o vínculo com o `.md` após reiniciar.

## Goals

1. Painel **Camadas** leve, ancorado no ícone já existente na dock inferior direita, listando os nós do canvas em ordem de `z`.
2. Cada linha permite selecionar/focar o nó e alterar sua ordem: **Trazer para frente** e **Enviar para trás**.
3. Paleta de comandos `Ctrl+K` com ações já existentes, pesquisáveis por nome, sem adicionar botões à toolbar principal.
4. `vaultPath` sobrevive a salvar/recarregar `workspace.json`.

## Non-goals

- Não criar sistema de grupos, pastas visuais, lock/hide de nós ou novos campos persistidos.
- Não mudar o schema `2`, a toolbar principal, os atalhos existentes nem adicionar dependências.
- Não mexer em PTY, CLI, portais ou comportamentos do Obsidian além do bug de persistência.

## Anti-goals

- Painel fixo ocupando canvas permanentemente.
- Paleta com comandos novos que exijam confirmação ou estado adicional.
- Qualquer push/merge/redeploy.

## Constraints

- Electron + React + TypeScript + Zustand + CSS puro; ícones SVG inline existentes.
- UI em português; `role`, `aria-label`, foco e `Escape` funcionando.
- Toolbar principal continua com exatamente 8 botões (`tests/toolbar-parity.test.ts`).
- Commits apenas locais; verificação final com typecheck, testes e builds.

## Approaches

### Camadas
- **A) Botão único de trazer para frente** — mínimo, mas não responde "o que são camadas". Descartado.
- **B) Painel lateral fixo** — sempre visível, começa espaço do canvas. Descartado.
- **C) Overlay leve ancorado no ícone existente** (escolhido) — aproveita affordance já desenhada, abre/fecha sob demanda, mostra ordem e ações. Custo: mais um componente e estado local em `App`.

### Ações rápidas
- **A) Mais botões na toolbar** — quebra a paridade de 8 botões. Descartado.
- **B) Submenu no menu de contexto** — escondido e depende de seleção. Descartado.
- **C) Paleta `Ctrl+K`** (escolhido) — padrão conhecido, pesquisa por nome, reusa eventos/ações existentes. Custo: precisa tratar foco e não conflitar com inputs.

### Persistência do vault
- Único caminho correto: preservar `vaultPath` em `normalizeNode` quando `type === 'note'`. Sem alternativa válida.

## Decisions (minhas, por delegação)

- A paleta usa `Ctrl+K` (também aceita `Cmd+K` para consistência entre plataformas) e ignora o atalho quando o foco está em input/textarea/select/webview.
- O painel de camadas ordena a lista por `z` decrescente (frente primeiro) e marca o nó selecionado.
- "Enviar para trás" usa `min(z) - 1`; "Trazer para frente" usa `max(z) + 1`. Não haverá renumerização global.
- A correção de `vaultPath` é coberta por teste de regressão, não apenas inspeção de código.

## What's left to the builder

- Plano implementável com TDD, commits pequenos por item e verificação final completa.
- Nenhuma dúvida pendente para o usuário.
