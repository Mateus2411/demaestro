# Física das cordas do canvas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deixar as conexões com física suave e estável, sem salto quando os nós são arrastados.

**Architecture:** `rope.ts` concentra o solver Verlet e a nova mutação de pontas; `Connections.tsx` usa essa mutação no loop de animação. O modelo `Connection` e a persistência não mudam.

**Tech Stack:** TypeScript, React, SVG path, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-demaestro-rope-physics-design.md`

## Global Constraints
- Nenhuma dependência nova.
- Nenhuma mudança em `Connection`, IPC ou `workspace.json`.
- UI e mensagens em português.
- Toolbar principal continua com exatamente 8 botões.

## Review Focus
- Corda recém-criada não começa com sag exagerado: teste com sag inicial ≤ 8% da distância.
- Depois de 120 passos a corda não afunda muito: teste com desvio máximo < 10% da distância.
- Mover as pontas não recria a corda: teste preserva identidade dos pontos internos e atualiza `rest`.
- Salto brusco de pontas não gera `NaN`: teste roda 60 passos após o salto e exige valores finitos.
- `Connections.tsx` não chama mais `createRope` ao mover nós: teste de fonte.

---

### Task 1: Solver e atualização de pontas

**Files:**
- Modify: `src/renderer/src/canvas/rope.ts`
- Modify: `tests/rope.test.ts`

**Interfaces:**
- Produces: `setRopeEndpoints(rope: Rope, from: Point, to: Point): void`.

- [ ] **Step 1: Escrever testes que falham**

```ts
it('começa com sag suave', () => {
  const rope = createRope({ x: 0, y: 0 }, { x: 200, y: 0 })
  const sag = Math.max(...rope.points.map((p) => p.y))
  expect(sag).toBeLessThanOrEqual(16)
})

it('mantém o afundamento limitado após 120 passos', () => {
  const rope = createRope({ x: 0, y: 0 }, { x: 200, y: 0 })
  for (let i = 0; i < 120; i++) stepRope(rope, 1 / 60)
  const sag = Math.max(...rope.points.map((p) => p.y))
  expect(sag).toBeLessThan(20)
  expect(rope.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true)
})

it('atualiza as pontas sem recriar os pontos internos', () => {
  const rope = createRope({ x: 0, y: 0 }, { x: 200, y: 0 })
  for (let i = 0; i < 30; i++) stepRope(rope, 1 / 60)
  const interior = rope.points.slice(1, -1)
  setRopeEndpoints(rope, { x: 0, y: 0 }, { x: 400, y: 0 })
  expect(rope.from).toEqual({ x: 0, y: 0 })
  expect(rope.to).toEqual({ x: 400, y: 0 })
  expect(rope.rest).toBeCloseTo(20, 5)
  rope.points.slice(1, -1).forEach((p, i) => expect(p).toBe(interior[i]))
})
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npx vitest run tests/rope.test.ts`
Expected: FAIL com `setRopeEndpoints is not a function` e sag acima do limite.

- [ ] **Step 3: Ajustar solver e adicionar `setRopeEndpoints`**

Em `rope.ts`: sag inicial `dist * 0.06`; constantes `gravity = 260`, `damping = 0.985`, `substeps = 8`, `iterations = 4`; `setRopeEndpoints` copia `from`/`to` e recalcula `rest` sem tocar em `points`/`prev`.

- [ ] **Step 4: Rodar teste e suíte**

Run: `npx vitest run tests/rope.test.ts && npm test && npm run typecheck`
Expected: todos PASS.

- [ ] **Step 5: Commitar**

```bash
git add src/renderer/src/canvas/rope.ts tests/rope.test.ts
git commit -m "feat: suavizar física das cordas"
```

### Task 2: Usar atualização incremental no canvas

**Files:**
- Modify: `src/renderer/src/canvas/Connections.tsx`
- Create: `tests/rope-connections.test.ts`

**Interfaces:**
- Consumes: `setRopeEndpoints(rope, from, to)`.

- [ ] **Step 1: Escrever teste que falha**

```ts
const code = readFileSync(resolve(__dirname, '../src/renderer/src/canvas/Connections.tsx'), 'utf8')
expect(code).toContain('setRopeEndpoints(entry.rope, af, at)')
expect(code).not.toContain('entry.rope = createRope(af, at)')
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npx vitest run tests/rope-connections.test.ts`
Expected: FAIL com `expected ... to contain 'setRopeEndpoints(entry.rope, af, at)'`.

- [ ] **Step 3: Trocar recriação por atualização**

Em `Connections.tsx`, no ramo `else`, remover a condição `moved` e chamar sempre `setRopeEndpoints(entry.rope, af, at)`, mantendo `entry.from`/`entry.to` atualizados.

- [ ] **Step 4: Rodar teste e suíte**

Run: `npx vitest run tests/rope-connections.test.ts && npm test && npm run typecheck`
Expected: todos PASS.

- [ ] **Step 5: Commitar**

```bash
git add src/renderer/src/canvas/Connections.tsx tests/rope-connections.test.ts
git commit -m "feat: arrastar nós sem reiniciar cordas"
```

### Task 3: Verificação final

- [ ] **Step 1: Rodar verificação completa**

Run: `npm run typecheck && npm test && npm run build:dir && npm run build`
Expected: exits 0 e `git status --short` vazio.
