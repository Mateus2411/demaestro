# Nomes papéis para janelas do Demaestro — desenho

## Objetivo

Permitir dar/renomear janelas (nós) com nomes de papel — `Orquestrador`, `Searcher`, `Revisor` etc. — pela interface e pelo CLI, sem mudar o modelo de dados: o nome continua sendo `CanvasNode.title`, que já é o `name` usado por `list`, `ask`, `send`, `interrupt` e `check`.

## Decisões

1. **Fonte única:** `title`. Nenhum campo `role` novo. Renomear muda imediatamente a resolução por nome em todos os comandos.
2. **Interface:**
   - `F2` inicia a renomeação inline do nó selecionado (mesmo evento `demaestro:rename-node` da toolbar).
   - Botão "Renomear" na barra de contexto do nó selecionado.
   - O campo inline usa um `<datalist>` com sugestões de papéis; a toolbar permanece com exatamente 8 ícones (teste de paridade visual).
3. **CLI:** `omaestri rename <alvo> <novo nome>`, `omaestri rename --target <alvo> --title "<novo nome>"` e `omaestri rename "<novo nome>"` (renomeia o terminal chamador, equivalente a `@me`). Retorna `{ id, type, title, previousTitle }`.
4. **Alvo:** id, nome/título, prefixo de id/nome, case-insensitive; `@me`/`me`/`self` = terminal chamador. Ambiguideade gera erro, não escolha arbitrária.
5. **Normalização:** trim, colapso de espaços, remoção de controles, máximo de 80 caracteres; vazio é erro no CLI e cancela no inline.
6. **Erros:** em português, como o restante dos comandos novos; erro do renderer propagado como `{ ok: false, error }`.
7. **Escopo:** terminal, nota e portal. Sem Novas dependências; ícones SVG inline; testes com Vitest.

## Fora de escopo

- Ícones/cores por papel (o papel é só o nome).
- Renomeação de janelas de outro processo/app que não seja nó do canvas.
- Persistência separada de papéis ou histórico de nomes antigos.
