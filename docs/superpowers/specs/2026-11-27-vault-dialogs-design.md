# Polimento visual: notas da vault, explorador e chat de preset

## Intenção

Os três diálogos mais usados para trabalho com conhecimento (editor de nota do vault, explorador da vault e chat de preset) ainda parecem formulários genéricos: títulos soltos, campos sem ritmo, listas sem hierarquia e estados vazios sem orientação. O usuário pediu explicitamente para ficarem "mais bonitos", sem mudar comportamento e sem pedir decisões.

## Objetivos

- Dar aos três diálogos uma linguagem visual comum: **caderno editorial** — papel(superfície), tinta(texto), acento azul e detalhes tipográficos discretos.
- Criar hierarquia clara: identidade do diálogo → contexto/caminho → conteúdo principal → ações.
- Tornar estados vazios, seleção e alterações não salvas legíveis sem depender só de cor.
- Manter a sensação de app nativo e compacto do Maestri, não de landing page.

## Não objetivos

- Não mudar IPC, store, prompts, validação, persistência nem atalhos.
- Não alterar a toolbar principal, a sidebar, o canvas nem o tema global.
- Não adicionar dependências, fontes externas, imagens ou ícones novos (usar `Icons.tsx`).
- Não transformar preview em sempre aberto nem esconder ações existentes.

## Restrições

- UI em português; CSS puro; ícones SVG inline; tokens CSS existentes (`--surface`, `--surface-muted`, `--accent`, `--accent-soft`, `--border`, `--text*`, `--amber`).
- Todos os IDs e rótulos usados por testes e automação permanecem (`vault-note-path`, `vault-compose-*`, `vault-chat-*`, `vault-explorer-*`, `preset-chat-*`, textos "Alterações não salvas", "Aplicar como padrão", etc.).
- Respeitar `prefers-reduced-motion` (já global) e dark/system themes.
- Cada lote termina com commits locais; sem push, merge ou redeploy.

## Abordagens consideradas

1. **Só CSS.** Rápido, mas não permite cabeçalhos com identidade, badges de contagem nem estados vazios com orientação.
2. **Refatorar todos os diálogos para um componente compartilhado.** Mais DRY, porém arriscado: os três têm estruturas e fluxos diferentes e os testes leem JSX específico.
3. **Escopo local por diálogo (escolhida).** Pequenas mudanças de JSX para semântica e ornamentos + CSS escopado às classes de cada diálogo. Mantém compatibilidade e permite revisão lote a lote.

## Desenho

### Linguagem compartilhada

- `dialog-mark`: quadrado arredondado com ícone do domínio (nota, pasta, terminal/preset) e fundo `accent-soft`.
- `dialog-eyebrow`: rótulo minúsculo em caixa alta com tracking, acima do título.
- `note-column-count` / `dialog-chip`: contadores e contexto em pills discretos.
- Cabeçalhos com leve gradiente de superfície e separador inferior.
- Campos com foco em `accent` + halo `accent-soft`; transições curtas (≤180ms).
- Itens ativos da árvore com barra lateral de acento, não só mudança de cor.

### Editor de nota no vault

- Cabeçalho com mark de nota, eyebrow "Vault · Obsidian" e caminho num chip com ícone de pasta.
- Árvore com contador de notas; editor com contador de caracteres ao lado de "Conteúdo"; prévia com resumo estilizado.
- Chat lateral com bolhas que mostram "Você" e "IA", estado vazio com ícone e instrução.

### Explorador da vault

- Cabeçalho com mark de pasta, eyebrow "Vault · Explorador", caminho e chips `N notas` / `M pastas`.
- Busca preservada, com foco mais visível; árvore com item ativo mais evidente.
- Meta da nota com pill de estado (ponto + texto) para "Sem alterações" / "Alterações não salvas".
- Corpo com coluna de edição mais arejada e prévia com altura controlada.

### Chat de preset

- Cabeçalho próprio com mark, eyebrow "Agente · Preset", título e botão de fechar.
- Contexto do agente em faixa dedicada; sugestões como cartões com ícone.
- Mensagens em cartões com avatar de role; estado vazio com ícone e copy.
- Composer com dica de `Enter`/`Shift+Enter` e indicador de "Pensando…" discretamente animado.
- Rodapé com seletor de preset padrão e ações agrupadas.

## Como validar

- Testes SSR dos três diálogos verificando os novos elementos semânticos e a presença dos IDs/rótulos antigos.
- Testes de CSS verificando regras escopadas e ausência de dependências externas.
- `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build` e `git status --short` limpo.
