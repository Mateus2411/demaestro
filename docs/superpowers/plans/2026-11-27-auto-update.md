# Auto-update Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** detectar, baixar e instalar uma versão nova do Demaestro sem recriar o instalador em cada uso.

**Architecture:** helpers puros em `src/shared/updates.ts`; `Updater` no main com `fetch`/fs nativos; rotas públicas no servidor; IPC `update:*`; seção na UI de Configurações; CLI `update`; script de publicação.

**Tech Stack:** TypeScript, Electron, Node 22 (`fetch`, `node:crypto`), React, Vitest, CSS puro.

**Spec:** `docs/superpowers/specs/2026-11-27-auto-update-design.md`

## Global Constraints
- Nenhuma dependência nova; UI em português; CSS puro; toolbar principal continua com 8 botões.
- Nada é baixado/executado sem confirmação; manifesto e artefato na mesma origem; SHA-256 obrigatório.
- Verificação final: `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build`, `git diff --check`, `git status --short` limpo. Somente commits locais.

## Review Focus
- Versão `0.1.10` vs `0.1.9` → nova; `v0.1.1` vs `0.1.1` → igual. Teste em Task 1.
- URL `file://`, `http://evil.test` ou artefato em origem diferente → rejeitar. Teste em Task 1.
- Manifest com hash curto/inválido → ignorar com segurança. Teste em Task 1.
- Download interrompido/hash divergente → não marcar `ready`, não instalar. Teste em Task 2.
- `/api/releases/download/..%2fsegredo` → 400, sem vazar arquivo. Teste em Task 3.

---

### Task 1 — Helpers de versão e manifesto
- Create: `src/shared/updates.ts`
- Modify: `src/shared/types.ts`, `src/shared/settings.ts`, `tests/settings.test.ts`
- Test: `tests/updates.test.ts`

**Interfaces:** produces `parseVersion`, `isNewerVersion`, `assertSafeUpdateUrl`, `resolveArtifactUrl`, `normalizeManifest`, `updateMessage`, `UpdateState`, `ReleaseManifest`.

- [ ] RED: escrever testes para versão, URL e manifesto; rodar e ver falha.
- [ ] GREEN: implementar helpers e campos `updateUrl`/`autoCheckEnabled` em settings com defaults `''`/`true`.
- [ ] Verificar testes; commit `feat: adicionar helpers de atualização e configurações`.

### Task 2 — Updater no main
- Create: `src/main/updater.ts`
- Test: `tests/updater.test.ts`

**Interfaces:** consumes helpers da Task 1. Produces `Updater` com `check()`, `download()`, `install()`, `applyPending()`, `getState()` e callback `onState`.

- [ ] RED: testar check (nova/igual), download com hash correto/incorreto e install gravando `pending.json`; ver falha.
- [ ] GREEN: implementar com `fetch`, `createHash`, streams e fs; injectar `fetchFn` para testes.
- [ ] Verificar; commit `feat: adicionar updater com verificação por SHA-256`.

### Task 3 — Servidor de releases e script de publicação
- Modify: `server/app.mjs`
- Create: `scripts/publish-release.mjs`, `server/releases/.gitkeep`
- Test: `tests/update-server.test.ts`

**Interfaces:** manifesto em `dataDir/releases/latest.json`; artefato em `dataDir/releases/<nome>`; rotas `GET /api/releases/latest` e `GET /api/releases/download/:nome`.

- [ ] RED: testar manifesto, download e path traversal; ver falha.
- [ ] GREEN: implementar rotas e script `publish:release` em `package.json`.
- [ ] Verificar; commit `feat: publicar releases no servidor local`.

### Task 4 — IPC, UI e CLI
- Modify: `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/api.ts`, `src/renderer/src/canvas/SettingsDialog.tsx`, `src/renderer/src/styles.css`, `cli/omaestri.mjs`, `src/main/cliBridge.ts`, `skills/demaestro/SKILL.md`
- Test: `tests/update-ipc-ui.test.ts`

**Interfaces:** canais `update:check`, `update:download`, `update:install`, `update:state`; comandos CLI `update check|install`.

- [ ] RED: testar que os canais, a seção "Atualizações", o comando CLI e a skill existem; ver falha.
- [ ] GREEN: implementar wiring, UI e documentação.
- [ ] Verificar; commit `feat: adicionar painel e comandos de atualização`.

### Task 5 — Verificação final
- [ ] Rodar `npm run typecheck`, `npm test`, `npm run build:dir`, `npm run build`, `git diff --check`.
- [ ] Confirmar `git status --short` vazio.
