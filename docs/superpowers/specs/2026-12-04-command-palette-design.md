# Command Palette — design

## Intent
Transformar a paleta atual (busca substitutiva plana) em uma superfície global,
centralizada e profissional para buscar e executar ações do Demaestro, com
 aparência inspirada em Raycast/VS Code/Linear mas usando tokens próprios do app.

## Goals
- Modal ~600px, dark theme nativo, blur/transparência, bordas e sombra sutis.
- Campo no topo com placeholder em inglês solicitado; resultados por categoria.
- Ícones, descrição e atalhos à direita; item ativo com destaque discreto.
- Abertura/fechamento por Ctrl+P/Cmd+P e Escape; navegação por setas; Enter executa.
- Fuzzy matching, comandos recentes, busca de configurações.
- Navegação entre categorias com Tab/Shift+Tab e tabs clicáveis.
- Registro extensível para módulos/plugins via `registerCommands`/`unregisterCommands`.
- Compatibilidade com Windows; atalho ignorado em campos de texto/webviews.

## Non-goals
- Não criar novo atalho global (substitui o antigo Ctrl+K por Ctrl+P/Cmd+P).
- Não duplicar ações existentes: reutiliza os eventos `demaestro:*` já implementados.
- Não adicionar dependências ou backend/IPC novo.
- Não substituir o guia de primeiros passos nem o diálogo de configurações.

## Constraints
- Manter `filterCommands`, `COMMANDS`, `CommandPalette`, `id="command-palette-input"`,
  `aria-label="Paleta de comandos"` e os eventos usados por testes/código.
- IDs de toolbar e rótulos PT-BR existentes permanecem.
- CSS puro, ícones SVG inline existentes em `Icons.tsx`.

## Approaches
1. **Expandir a paleta atual (escolhido).** `commands.ts` vira registro com
   categoria, ícone, atalho, palavras-chave, recentes e API de registro;
   `CommandPalette.tsx` ganha UI Raycast-like; CSS substitui o bloco antigo.
   Baixo risco, reaproveita.até o fim os eventos e testes atuais.
2. **Componente novo convivendo com o antigo.** Mais rápido de isolar, mas
   duplicaria atalho, lista e responsabilidade — contrariando o requisito.
3. **Mover tudo para o main process.** Daria registro “global” real entre janelas,
   mas exigiria IPC e mais superfície de bugs sem necessidade para este app.

## Design
- `Command` ganha `category`, `icon?`, `shortcut?`, `keywords?`, `setting?`.
- Categorias: General, Workspace, Terminals, Notes, Portals, Agents, Settings.
- Comandos atuais são distribuídos sem mudar ids/events; comandos de configurações
  são gerados a partir de rótulos reais do `SettingsDialog` e abrem Configurações
  com o evento existente.
- `filterCommands` passa a fuzzy matching (subsequência + scored prefixo/palavra)
  e continua aceitando `VAU`/`explorador` como hoje.
- `recentCommands` persiste em `localStorage` por chave de versão, capturada na
  execução; “Recent” aparece quando não há query.
- Registro dinâmico: `registerCommands(commands)` retorna disposer;
  `unregisterCommands(ids)`; mudanças emitem `demaestro:commands-changed`,
  ouvido pela paleta para atualizar em tempo real.
- Navegação: ↑↓ percorre resultados planos ordenados por categoria; Tab/Shift+Tab
  move o foco entre tabs de categoria; clicar tab filtra; Enter executa; Esc fecha.
- Animação de entrada/saída com classes CSS e `animation` (saída usando estado
  local `closing` e `setTimeout` limpo no unmount).

## Builder notes
- Implementar em `src/renderer/src/canvas/commands.ts`, `CommandPalette.tsx`,
  `styles.css`, `Icons.tsx` (se precisar de ícones) e testes em `tests/command-palette.test.ts`.
- Validar com `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build`.
