# Demaestro — Redesign visual (paridade com Maestri)

Data: 2026-11-26
Status: aprovado pelo pedido do usuário ("fazendo mais igual, além de fazer mais bonito")

## Objetivo

Substituir a UI dark genérica atual pelo sistema visual do Maestri real:
canvas branco com grid fino, toolbar flutuante só de ícones, nós de vidro,
seleção em tracejado azul, notas adesivas coloridas, terminal escuro dentro do
card claro, minimapa escuro, cordas com estados e controles discretos.
Manter TODAS as funções atuais, o CLI e os testes.

## Referência (open-maestri, GPL-3.0 — comportamento/estilo, sem copiar código)

- Sources/Shared/Constants.swift (grid 16, zoom 0.1–3.0, rope 21 pontos)
- Sources/Canvas/Visual/CanvasBackground.swift (fundo branco + grid)
- Sources/Canvas/Visual/CanvasToolbar.swift (toolbar branca flutuante 32×28)
- Sources/Canvas/NodeLayer/NodeShellView.swift (vidro, header 32, tracejado)
- Sources/WorkspaceCanvas/WorkspaceCanvasView.swift (toolbar de contexto, zoom)
- Sources/Canvas/Minimap/MinimapView.swift (preto 0.75, viewport azul)
- Sources/Canvas/ConnectionLayer/RopePathRenderer.swift (cores por estado)
- Sources/WorkspaceCanvas/NoteContextToolbar.swift (paleta de notas)

## Tokens

```css
--bg-canvas: #ffffff;
--grid: #ececee;
--surface: rgba(255, 255, 255, 0.78);
--surface-solid: #ffffff;
--surface-muted: #f5f5f7;
--border: rgba(0, 0, 0, 0.10);
--border-strong: rgba(0, 0, 0, 0.16);
--text: #1d1d1f;
--text-secondary: #6e6e73;
--text-tertiary: #9a9aa0;
--accent: #0a84ff;
--accent-soft: rgba(10, 132, 255, 0.10);
--green: #34c759;
--amber: #ff9f0a;
--red: #ff3b30;
--shadow-node: 0 3px 10px rgba(0, 0, 0, 0.15);
--shadow-float: 0 2px 8px rgba(0, 0, 0, 0.08);
--radius-node: 10px;
--radius-float: 10px;
--radius-control: 6px;
--font: -apple-system, "SF Pro Text", "Segoe UI Variable Text", "Segoe UI", Inter, system-ui, sans-serif;
```

## Componentes

### 1. Canvas
- Fundo branco puro; grid de linhas a cada 16px, cor #ECECEE, 1px (simular 0.5px com alpha).
- Grid esmaece/desaparece com zoom < 0.5; volta suave.
- Cursor default; panning = grabbing; connect = crosshair.
- Clique no vazio desmarca o nó.

### 2. Toolbar principal
- Fixa no topo, 8px, centralizada; fundo branco; raio 10; borda 0.5px rgba(0,0,0,.08); sombra float; padding 5px 8px.
- Botões 32×28, raio 6, ícones SVG 16px stroke 1.7; hover rgba(0,0,0,.06); ativo accent + accent-soft; tooltip abaixo após 500ms.
- Ferramentas: Selecionar (cursor), Terminal (abre diálogo), Nota, Portal, Conectar (link).
- Divisor 1px #e5e5e7 entre grupos.

### 3. Toolbar de contexto do nó selecionado
- Segundo pill 12px abaixo da principal; mostra ícone + título truncado + ações:
  Conectar, Duplicar, Excluir. Excluir fica vermelho no hover.
- Duplicar cria cópia com novo id e offset (+24,+24), mesmo tipo/conteúdo.
- Some ao desmarcar.

### 4. Node shell
- Card de vidro: rgba(255,255,255,.78), backdrop-filter blur(18px) saturate(1.4), raio 10, borda rgba(0,0,0,.08), sombra 0 3px 10px rgba(0,0,0,.15).
- Header 32px: ícone do tipo 13px colorido (terminal #0a84ff, nota #ff9f0a, portal #bf5af2), título 12px/500, status dot 7px, botão fechar × só no hover.
- Duplo clique no título renomeia inline (input transparente).
- Seleção: outline tracejado azul 2px, dash 6 4, offset 3px, raio 14 (assinatura do Maestri).
- Handles de resize: círculos brancos 8px com borda, só no hover/seleção.
- Trazer para frente ao selecionar (z = max+1).

### 5. Terminal
- xterm tema escuro refinado: bg #1c1c1e, fg #e5e5e7, cursor #0a84ff, selection rgba(10,132,255,.30), ANSI: red #ff453a, green #32d74b, yellow #ffd60a, blue #0a84ff, magenta #bf5af2, cyan #64d2ff, white #e5e5e7 + brights.
- Fonte 12.5 "Cascadia Code", "SF Mono", Consolas, monospace; padding 8.
- Footer 26px: ícone pasta + preset/cwd em 10px mono secundário.

### 6. Nota
- Adesivo amarelo #fef7c3; header tint rgba(255,214,10,.28); texto #3a3320.
- Textarea transparente, preview com tipografia legível; sem tema dark.

### 7. Portal
- Card branco; barra #f5f5f7 com globo, voltar/avançar/recarregar e input branco arredondado; webview ocupa o resto.

### 8. Conexões
- Corda Verlet existente (21 pontos) mantida.
- Idle: #8e8e93, dashed 4 4, 1.5px, opacity .75.
- Hover: accent, 2px, sólido.
- Sem glow azul.

### 9. Minimapa + controles
- Minimapa escuro rgba(0,0,0,.78), 168×116, raio 10, nós brancos .5, viewport fill azul .25 + borda #0a84ff.
- Clique no minimapa centraliza o viewport.
- Escondido por padrão; botão de mapa (círculo 32) alterna.
- Canto inferior direito: coluna com botão mapa e pill de zoom (− 100% +), fundo branco 90%, borda, sombra; 12px de margem.

### 10. Empty state
- Centralizado: marca geométrica 44px, "Demaestro" 22/600, tagline "Seu canvas espacial para agentes de IA".
- Três cards de ação (Terminal, Nota, Portal) 140×84, brancos, raio 12, hover eleva; atalho no rodapé do card.
- Dica inferior: "Arraste para navegar · Ctrl+scroll para zoom".

### 11. Diálogos
- Overlay rgba(0,0,0,.28) + blur(2px); sheet branco 460px, raio 14, sombra grande.
- Título 17/600; labels 11 uppercase secundário; inputs 36px em #f5f5f7.
- Presets em grid 2 colunas com dot colorido, nome e comando; card selecionado com borda accent.
- Primário accent; secundário #f2f2f7.

### 12. Movimento
- 120ms ease para hover/active; fade-in 180ms na toolbar/empty state.
- Respeitar prefers-reduced-motion.

## Regras técnicas

- CSS puro, nenhuma dependência nova.
- Ícones inline SVG em `src/renderer/src/canvas/Icons.tsx`.
- Extrair a criação de nós para `src/renderer/src/canvas/createNode.ts` (mesma lógica do Toolbar atual) e reutilizar em Toolbar, EmptyState e Duplicar.
- NÃO alterar `src/shared/types.ts`, `src/shared/workspace.ts`, `src/main/*`, `src/preload/*`, CLI, testes, package.json.
- `App.tsx`: apenas adicionar EmptyState e ZoomControls; preservar handlers, atalhos e autosave.
- Acessibilidade: `aria-label`/`title` em botões só de ícone, foco visível, contraste.
- Sem emojis como ícones.

## Aceite

- `npm run typecheck` 0 erros.
- `npm test` 35/35.
- `npm run build` exit 0, sem warning IMPORT_IS_UNDEFINED.
- Aparência final conferida por screenshot: canvas branco, toolbar de ícones, nós claros, terminal escuro, nota amarela, minimapa escuro, seleção tracejada.
