# Demaestro Visual Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Substituir a UI dark atual pela paridade visual do Maestri: canvas branco com grid, toolbar flutuante de ícones, nós de vidro, seleção tracejada azul, notas amarelas, terminal escuro, minimapa escuro e cordas discretas, sem perder funções.

**Architecture:** CSS puro com tokens no `:root`; ícones SVG inline em `Icons.tsx`; criação/duplicação de nós centralizada em `createNode.ts`; App compõe Toolbar, ContextToolbar, Canvas, EmptyState, ZoomControls e Minimap. Store continua dona do workspace e da persistência.

**Tech Stack:** Electron + React 19 + TypeScript + Zustand + xterm, CSS puro, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-26-demaestro-visual-redesign.md`

## Global Constraints

- CSS puro; nenhuma dependência nova.
- Não alterar `src/shared/types.ts`, `src/shared/workspace.ts`, `src/main/*`, `src/preload/*`, `cli/*`, `package.json` nem os testes existentes.
- Manter atalhos, CLI, autosave, PTY, webview e física da corda.
- `aria-label`/`title` em ícones; foco visível; `prefers-reduced-motion`.
- Sem emojis como ícones; sem copiar código/assets do app proprietário.
- Aceite: typecheck 0 erros, 35 testes existentes + novos verdes, build sem `IMPORT_IS_UNDEFINED`, screenshot confere paridade.

## Review Focus

- Canvas em zoom muito baixo: grid some suavemente sem desaparecer a UI.
- Estado vazio: ações criam nós no centro do viewport com os tamanhos corretos.
- Duplicar nó: novo id, offset +24/+24, tipo/conteúdo preservados.
- Seleção de nó: traz para frente sem alterar z dos demais de forma destrutiva.
- Minimap escondido por padrão e clique centraliza viewport.

---

### Task 1: Tokens visuais, ícones e estilos base

**Files:**
- Modify: `src/renderer/src/styles.css`
- Create: `src/renderer/src/canvas/Icons.tsx`
- Modify: `src/renderer/index.html`
- Test: `tests/visual-system.test.ts`

**Interfaces:**
- Produces: `VISUAL_TOKENS`, `Icon({ name, size?, className? })` com nomes `cursor|terminal|note|portal|link|close|chevron-left|chevron-right|reload|map|minus|plus|copy|trash|folder|globe`.

- [ ] **Step 1: escrever teste que falha para tokens e ícones**
- [ ] **Step 2: rodar e ver falhar**
- [ ] **Step 3: implementar tokens CSS, ícones SVG e meta tags**
- [ ] **Step 4: rodar teste e ver passar**

### Task 2: Fábrica de nós e duplicação

**Files:**
- Create: `src/renderer/src/canvas/createNode.ts`
- Modify: `src/renderer/src/store.ts`
- Modify: `src/renderer/src/canvas/Toolbar.tsx`
- Test: `tests/create-node.test.ts`, `tests/store-visual.test.ts`

**Interfaces:**
- Produces: `createCanvasNode(type, nodes, viewport, opts?, center?)`, `duplicateNode(node, nodes)`, `nextTitle(prefix, nodes, type)`.

- [ ] **Step 1: escrever testes de criação, duplicação e z-order ao selecionar**
- [ ] **Step 2: rodar e ver falhar**
- [ ] **Step 3: implementar fábrica, duplicação e `select` com bring-to-front**
- [ ] **Step 4: rodar testes e ver passar**

### Task 3: Chrome do canvas (toolbar, contexto, empty state, zoom, minimapa)

**Files:**
- Create: `src/renderer/src/canvas/ContextToolbar.tsx`, `src/renderer/src/canvas/EmptyState.tsx`, `src/renderer/src/canvas/ZoomControls.tsx`, `src/renderer/src/canvas/visualMath.ts`
- Modify: `src/renderer/src/App.tsx`, `src/renderer/src/canvas/Canvas.tsx`, `src/renderer/src/canvas/Toolbar.tsx`, `src/renderer/src/canvas/Minimap.tsx`
- Test: `tests/visual-math.test.ts`

**Interfaces:**
- Produces: `gridOpacity(zoom)`, `formatZoom(zoom)`, `minimapLayout(nodes, viewport, width, height)`.

- [ ] **Step 1: escrever testes para grid/zoom/minimapa e desmarcar no clique vazio**
- [ ] **Step 2: rodar e ver falhar**
- [ ] **Step 3: implementar componentes e ligar ao App/Canvas**
- [ ] **Step 4: rodar testes e ver passar**

### Task 4: Nós, terminal, nota, portal, corda e diálogo

**Files:**
- Modify: `src/renderer/src/canvas/NodeShell.tsx`, `TerminalNode.tsx`, `NoteNode.tsx`, `PortalNode.tsx`, `Connections.tsx`, `NewTerminalDialog.tsx`
- Create: `src/renderer/src/canvas/terminalTheme.ts`
- Test: `tests/terminal-theme.test.ts`

**Interfaces:**
- Produces: `TERMINAL_THEME`, `terminalOptions`.

- [ ] **Step 1: escrever teste do tema do terminal**
- [ ] **Step 2: rodar e ver falhar**
- [ ] **Step 3: aplicar headers/cores/seleção/renomeio/close e cordas/diálogo**
- [ ] **Step 4: rodar teste e ver passar**

### Task 5: Verificação final e polimento

- [ ] **Step 1: `npm run typecheck`**
- [ ] **Step 2: `npm test`**
- [ ] **Step 3: `npm run build:dir`**
- [ ] **Step 4: screenshot da UI e comparação visual com a referência**
- [ ] **Step 5: corrigir divergências encontradas e repetir verificação**

---

## Rulings

- Execução direta no branch atual: o usuário pediu explicitamente "apenas continue ... não me peça nada"; nenhum push/merge remoto será feito.
