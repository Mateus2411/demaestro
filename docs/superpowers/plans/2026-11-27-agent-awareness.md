# Consciência do Agente — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) ou superpowers:executing-plans. Passos usam checkbox (`- [ ]`).

**Goal:** dar identidade, consciência do ambiente e controle administrativo aos agentes do Demaestro, via CLI e UI.

**Architecture:** builders puros em `src/shared/agentAwareness.ts`; `CliBridge` expõe `self`, `context`, `briefing`, `control`; renderer adiciona handler `control:focus` e um diálogo "Consciência do agente"; SKILL.md documenta os comandos.

**Tech Stack:** TypeScript, React, IPC existente do Electron, Vitest, CSS puro.

**Spec:** `docs/superpowers/specs/2026-11-27-agent-awareness-design.md`

## Global Constraints
- UI em português; CSS puro; ícones SVG inline; nenhuma dependência nova.
- Preservar strings/IDs usados por testes e a toolbar principal com exatamente 8 botões.
- Nada é escrito no PTY sem comando explícito do usuário/agente.
- Verificação final: `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build`, `git status --short` vazio; somente commits locais.

## Review Focus
- Identidade com `terminalId` inexistente → usar primeiro terminal; com workspace vazio → não quebrar.
- Briefing com nomes especiais/quebras de linha → continua legível e sem comandos injetados.
- `control` com alvo inválido → erro claro, sem renomear o nó errado.
- Foco em nó removido → erro, não exceção não tratada.
- Diálogo fechado/não montado → nenhum listener ou timer órfão.

---

### Task 1 — Builders de consciência
- Create: `src/shared/agentAwareness.ts`
- Test: `tests/agent-awareness.test.ts`
- Produces: `buildAgentIdentity`, `buildEnvironmentContext`, `buildAwarenessBriefing`.

- [ ] RED: identidade do terminal atual com peers sem si mesmo; contexto conta nós; briefing contém nome/workspace/comandos.
- [ ] GREEN: implementar builders puros.
- [ ] Verificar teste e suíte; commit `feat: adicionar consciência de identidade e ambiente do agente`.

### Task 2 — Comandos CLI
- Modify: `cli/omaestri.mjs`, `src/main/cliBridge.ts`
- Test: `tests/agent-awareness-cli.test.ts`
- Consumes: builders da Task 1.

- [ ] RED: `parseArgv` reconhece `self`/`context`/`briefing`/`control`; handlers devolvem dados e rejeitam ação inválida.
- [ ] GREEN: implementar casos no bridge, resolvendo alvo por `terminalId`.
- [ ] Verificar; commit `feat: expor consciência do agente no CLI`.

### Task 3 — Controle no renderer e diálogo
- Create: `src/renderer/src/cliHandlers/awareness.ts`, `src/renderer/src/canvas/AgentAwarenessDialog.tsx`
- Modify: `src/renderer/src/App.tsx`, `commands.ts`, `api.ts`, `preload/index.ts`, `src/main/index.ts`, `src/renderer/src/styles.css`, `skills/demaestro/SKILL.md`
- Test: `tests/agent-awareness-ui.test.ts`

- [ ] RED: handler `focus` seleciona e centraliza nó; UI tem diálogo, comando na paleta e skill documenta `self`/`briefing`.
- [ ] GREEN: implementar handler, diálogo, wiring e documentação.
- [ ] Verificar; commit `feat: adicionar painel de consciência e controle do agente`.

### Task 4 — Verificação final
- [ ] Rodar `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build`, `git diff --check`.
- [ ] Confirmar `git status --short` vazio.
