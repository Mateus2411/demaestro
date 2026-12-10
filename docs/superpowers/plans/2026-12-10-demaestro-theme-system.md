# Sistema de temas e cores — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o par de temas fixo (Claro/Escuro + "Sistema" duplicado) por um sistema de 6 presets com accent configurável, tema personalizado, boot sem flash, contraste AA testado e piso de legibilidade de 11px/24px.

**Architecture:** Paletas estáticas em blocos CSS (`:root`, `[data-theme="dark"]`, `[data-preset="..."]`) para pintar no primeiro frame; apenas accent e tema personalizado são aplicados em runtime como variáveis inline. "Seguir o sistema" resolve claro/escuro via `matchMedia`, sem bloco CSS duplicado.

**Tech Stack:** Electron 45, React 19, TypeScript 5.9, Zustand 5, Vitest 5, CSS puro (sem preprocessador).

**Spec:** `docs/superpowers/specs/2026-12-10-demaestro-theme-system-design.md`

## Global Constraints

- Sem novas dependências (runtime ou dev).
- Electron 45 / Chromium ~134: `color-mix()` e `:focus-visible` disponíveis; sempre declarar fallback estático antes do `color-mix`.
- Manter exportados `TERMINAL_THEME` e `terminalOptionsFor(fontSize: number): ITerminalOptions` com o mesmo formato (testes e chamadores dependem).
- Manter o id de comando `settings-theme` (`commands.ts`) e a palavra "Tema" no diálogo de configurações.
- O bloco `:root` deve continuar contendo exatamente: `--bg-canvas: #fff`, `--grid: #f1f1f1`, `--sidebar-bg: #eaf4fb`, `--surface: rgba(255, 255, 255, .78)`, `--text: #1d1d1f`, `--accent: #0a84ff`, `--shadow-node: 0 3px 10px rgba(0, 0, 0, .15)`, `--font:`, e a string `:root[data-theme="dark"] {\n  color-scheme: dark;` (testes `visual-system.test.ts` leem o CSS como texto).
- Testes que leem CSS normalizam CRLF: `.replace(/\r\n/g, '\n')`.
- Toda cópia de interface em pt-BR.
- Rodar testes com `npx vitest run <arquivo>` e tipo com `npm run typecheck`.

## Review Focus

1. `settings.json` da versão 0.2.0 com `theme: 'system'` — deve migrar para `{ preset: 'light', followSystem: true }` sem perder nenhum outro campo.
2. `localStorage` ausente ou corrompido no boot — o `theme-init.js` não pode lançar nem deixar a tela sem tema.
3. Tema personalizado com base escura — `color-scheme` deve ser `dark` (scrollbars/nativos escuros), não `light`.
4. Accent alterado para cor de baixo contraste — `--on-accent` e `--accent-soft` devem manter legibilidade e o teste de AA deve pegar regressão.
5. `followSystem` ligado + seleção de preset — o estado salvo nunca pode ser contraditório (toggle ligado com preset Nord).

---

### Task 1: Contrato de dados e migração de settings

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/shared/settings.ts`
- Create: `tests/theme-settings.test.ts`
- Modify: `tests/settings.test.ts`
- Modify: `tests/desktop-cloud-settings.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `type ThemePresetId = 'light' | 'dark' | 'nord' | 'solarized' | 'contrast' | 'custom'`
  - `interface CustomThemeTokens { base: 'light' | 'dark'; bgCanvas: string; surface: string; text: string; textSecondary: string; border: string }`
  - `AppSettings.preset: ThemePresetId`, `AppSettings.accent: string`, `AppSettings.followSystem: boolean`, `AppSettings.custom: CustomThemeTokens`
  - `DEFAULT_CUSTOM_THEME: CustomThemeTokens`
  - `normalizeSettings(raw: unknown): AppSettings` (assinatura inalterada)

- [ ] **Step 1: Escrever o teste de migração e validação**

Criar `tests/theme-settings.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { DEFAULT_CUSTOM_THEME, DEFAULT_SETTINGS } from '../src/shared/types'
import { normalizeSettings } from '../src/shared/settings'

describe('theme settings', () => {
  it('migra theme legado para preset + followSystem', () => {
    expect(normalizeSettings({ theme: 'dark' })).toMatchObject({ preset: 'dark', followSystem: false })
    expect(normalizeSettings({ theme: 'light' })).toMatchObject({ preset: 'light', followSystem: false })
    expect(normalizeSettings({ theme: 'system' })).toMatchObject({ preset: 'light', followSystem: true })
  })

  it('preserva os demais campos ao migrar', () => {
    const out = normalizeSettings({ theme: 'system', terminalFontSize: 15, cloudUrl: 'https://x.test' })
    expect(out).toMatchObject({ preset: 'light', followSystem: true, terminalFontSize: 15, cloudUrl: 'https://x.test' })
  })

  it('rejeita preset e accent inválidos', () => {
    expect(normalizeSettings({ preset: 'neon' }).preset).toBe('light')
    for (const accent of ['red', '#12345', '#gggggg', '', 42]) {
      expect(normalizeSettings({ accent }).accent).toBe(DEFAULT_SETTINGS.accent)
    }
    expect(normalizeSettings({ accent: '#FF0000' }).accent).toBe('#ff0000')
  })

  it('followSystem ligado força preset light', () => {
    expect(normalizeSettings({ preset: 'nord', followSystem: true })).toMatchObject({ preset: 'light', followSystem: true })
  })

  it('valida o tema personalizado', () => {
    expect(normalizeSettings({ custom: null }).custom).toEqual(DEFAULT_CUSTOM_THEME)
    expect(normalizeSettings({ custom: { base: 'neon', bgCanvas: '#fff' } }).custom).toEqual(DEFAULT_CUSTOM_THEME)
    const ok = { base: 'dark', bgCanvas: '#101010', surface: '#181818', text: '#f5f5f5', textSecondary: '#c0c0c0', border: '#303030' }
    expect(normalizeSettings({ preset: 'custom', custom: ok }).custom).toEqual(ok)
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/theme-settings.test.ts`
Expected: FAIL — `preset`/`followSystem`/`custom` não existem em `AppSettings`.

- [ ] **Step 3: Implementar tipos e normalização**

Em `src/shared/types.ts`: remover `ThemeMode`; adicionar `ThemePresetId` e `CustomThemeTokens`; trocar `theme: ThemeMode` por `preset: ThemePresetId; accent: string; followSystem: boolean; custom: CustomThemeTokens`; em `DEFAULT_SETTINGS` usar `preset: 'light', accent: '#0a84ff', followSystem: false, custom: DEFAULT_CUSTOM_THEME`. Exportar:

```ts
export const DEFAULT_CUSTOM_THEME: CustomThemeTokens = {
  base: 'light', bgCanvas: '#ffffff', surface: '#ffffff', text: '#1d1d1f',
  textSecondary: '#6e6e73', border: '#e6e6e6'
}
```

Em `src/shared/settings.ts`: `THEMES` vira `PRESETS_VALID` com os 6 ids; normalizar `accent` com `/^#[0-9a-f]{6}$/i` e `toLowerCase()`; migrar `value.theme` (`light|dark|system`) quando `value.preset` não for válido; se `followSystem` for `true`, forçar `preset: 'light'`; validar `custom` campo a campo (5 hex + base em `light|dark`), caindo no default inteiro se qualquer campo falhar.

- [ ] **Step 4: Atualizar os testes existentes que citam `theme`**

Em `tests/settings.test.ts`, trocar o objeto esperado por `preset: 'light', accent: '#0a84ff', followSystem: false, custom: DEFAULT_CUSTOM_THEME` (importar `DEFAULT_CUSTOM_THEME`) e o caso inválido para `{ preset: 'neon', followSystem: 'no' }`. Em `tests/desktop-cloud-settings.test.ts`, trocar `expect(normalized.theme).toBe(DEFAULT_SETTINGS.theme)` por `expect(normalized.preset).toBe(DEFAULT_SETTINGS.preset)` nas duas ocorrências.

- [ ] **Step 5: Rodar e ver passar**

Run: `npx vitest run tests/theme-settings.test.ts tests/settings.test.ts tests/desktop-cloud-settings.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/shared/types.ts src/shared/settings.ts tests/theme-settings.test.ts tests/settings.test.ts tests/desktop-cloud-settings.test.ts
git commit -m "feat(theme): modelo de preset, accent e migração de settings"
```

---

### Task 2: Resolução do tema, boot sem flash e cache

**Files:**
- Create: `src/renderer/public/theme-init.js`
- Modify: `src/renderer/index.html`
- Modify: `src/renderer/src/settings.ts`
- Modify: `src/renderer/src/App.tsx`
- Create: `tests/theme-init.test.ts`
- Create: `tests/theme-resolve.test.ts`

**Interfaces:**
- Consumes: `ThemePresetId`, `CustomThemeTokens` (Task 1).
- Produces:
  - `resolveThemeBase(settings: Pick<AppSettings, 'preset' | 'followSystem' | 'custom'>, prefersDark: boolean): 'light' | 'dark'`
  - `applyTheme(settings: Pick<AppSettings, 'preset' | 'accent' | 'followSystem' | 'custom'>): void`
  - `THEME_CACHE_KEY = 'demaestro.theme'`
  - `onSystemThemeChange(cb: () => void): () => void`

- [ ] **Step 1: Escrever os testes**

`tests/theme-resolve.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { resolveThemeBase } from '../src/renderer/src/settings'
import { DEFAULT_CUSTOM_THEME } from '../src/shared/types'

const custom = (base: 'light' | 'dark') => ({ ...DEFAULT_CUSTOM_THEME, base })

describe('resolveThemeBase', () => {
  it('respeita presets de paleta fixa', () => {
    for (const preset of ['dark', 'nord', 'contrast'] as const) {
      expect(resolveThemeBase({ preset, followSystem: false, custom: DEFAULT_CUSTOM_THEME }, false)).toBe('dark')
    }
    for (const preset of ['light', 'solarized'] as const) {
      expect(resolveThemeBase({ preset, followSystem: false, custom: DEFAULT_CUSTOM_THEME }, true)).toBe('light')
    }
  })

  it('custom usa a base explícita, não o canvas', () => {
    expect(resolveThemeBase({ preset: 'custom', followSystem: false, custom: custom('dark') }, false)).toBe('dark')
    expect(resolveThemeBase({ preset: 'custom', followSystem: false, custom: custom('light') }, true)).toBe('light')
  })

  it('followSystem vence o preset e segue o SO', () => {
    expect(resolveThemeBase({ preset: 'nord', followSystem: true, custom: DEFAULT_CUSTOM_THEME }, true)).toBe('dark')
    expect(resolveThemeBase({ preset: 'nord', followSystem: true, custom: DEFAULT_CUSTOM_THEME }, false)).toBe('light')
  })
})
```

`tests/theme-init.test.ts` (executa o script real num contexto falso):

```ts
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import vm from 'node:vm'

const source = readFileSync(resolve(__dirname, '../src/renderer/public/theme-init.js'), 'utf8')

function run(cache: string | null, prefersDark = false) {
  const dataset: Record<string, string> = {}
  const style: Record<string, string> = {}
  const store = new Map<string, string>()
  if (cache !== null) store.set('demaestro.theme', cache)
  const sandbox = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null },
    matchMedia: () => ({ matches: prefersDark }),
    document: { documentElement: { dataset, style: { setProperty: (k: string, v: string) => { style[k] = v } } } }
  }
  vm.runInNewContext(source, sandbox)
  return { dataset, style }
}

describe('theme-init', () => {
  it('aplica preset, tema e accent do cache', () => {
    const out = run(JSON.stringify({ preset: 'nord', theme: 'dark', accent: '#88c0d0' }))
    expect(out.dataset.theme).toBe('dark')
    expect(out.dataset.preset).toBe('nord')
    expect(out.style['--accent']).toBe('#88c0d0')
  })

  it('respeita followSystem no boot', () => {
    const out = run(JSON.stringify({ preset: 'light', theme: 'light', accent: '#0a84ff', followSystem: true }), true)
    expect(out.dataset.theme).toBe('dark')
  })

  it('ignora cache ausente ou corrompido', () => {
    expect(() => run(null)).not.toThrow()
    expect(run('{not json')).toEqual({ dataset: {}, style: {} })
    expect(run(JSON.stringify({ preset: 'neon', theme: 'x', accent: 'red' })).dataset).toEqual({})
  })
})
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/theme-resolve.test.ts tests/theme-init.test.ts`
Expected: FAIL — `resolveThemeBase` não existe e `public/theme-init.js` não existe.

- [ ] **Step 3: Implementar `resolveThemeBase`, `applyTheme` e o cache**

Em `src/renderer/src/settings.ts`:

```ts
export const THEME_CACHE_KEY = 'demaestro.theme'

export function resolveThemeBase(
  settings: Pick<AppSettings, 'preset' | 'followSystem' | 'custom'>,
  prefersDark: boolean
): 'light' | 'dark' {
  if (settings.followSystem) return prefersDark ? 'dark' : 'light'
  if (settings.preset === 'custom') return settings.custom.base
  return settings.preset === 'dark' || settings.preset === 'nord' || settings.preset === 'contrast' ? 'dark' : 'light'
}
```

`applyTheme` (mantendo `--grid-opacity`): calcular `base = resolveThemeBase(settings, matchMedia('(prefers-color-scheme: dark)').matches)`; setar `root.dataset.theme = base`, `root.dataset.preset = settings.preset`, `root.style.colorScheme = base`, `--accent`; se `preset === 'custom'` setar inline `--bg-canvas`, `--surface`, `--text`, `--text-secondary`, `--border` a partir de `settings.custom`, senão remover essas 5 propriedades inline (`root.style.removeProperty`). Gravar `localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({ theme: base, preset: settings.preset, accent: settings.accent, followSystem: settings.followSystem }))` dentro de `try/catch`.

`onSystemThemeChange(cb)` usa `window.matchMedia('(prefers-color-scheme: dark)')` e `addEventListener('change', cb)`, devolvendo o cleanup.

- [ ] **Step 4: Criar o script de boot e plugar no HTML**

`src/renderer/public/theme-init.js` (script clássico, sem módulos, sem dependências) deve: ler `localStorage['demaestro.theme']`, fazer `JSON.parse` em `try/catch`, validar `preset` contra os 6 ids, `theme` contra `light|dark`, `accent` contra `/^#[0-9a-f]{6}$/i`, e só então setar `document.documentElement.dataset.theme`, `.dataset.preset` e `style.setProperty('--accent', accent)`. Se `followSystem === true`, usar `matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'` como `theme`. Qualquer validação falha ≠ 0 alterações.

Em `src/renderer/index.html`, adicionar no `<head>`, antes do bundle: `<script src="./theme-init.js"></script>`.

- [ ] **Step 5: Ligar o listener no App**

Em `src/renderer/src/App.tsx`, no efeito que carrega settings: chamar `applyTheme(loaded)` (já existe) e registrar `const offTheme = onSystemThemeChange(() => applyTheme(useSettings.getState().settings))`; retornar `offTheme()` no cleanup do efeito.

- [ ] **Step 6: Rodar e ver passar**

Run: `npx vitest run tests/theme-resolve.test.ts tests/theme-init.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/renderer/public/theme-init.js src/renderer/index.html src/renderer/src/settings.ts src/renderer/src/App.tsx tests/theme-resolve.test.ts tests/theme-init.test.ts
git commit -m "feat(theme): boot sem flash e resolução light/dark em runtime"
```

---

### Task 3: Tokens, presets CSS e teste de paridade

**Files:**
- Modify: `src/renderer/src/styles.css:1-193`
- Create: `tests/theme-tokens.helper.ts`
- Create: `tests/theme-parity.test.ts`
- Modify: `tests/visual-system.test.ts`
- Modify: `tests/dark-theme.test.ts`
- Delete: `tests/dark-contrast.test.ts` (substituído na Task 7)

**Interfaces:**
- Consumes: nada.
- Produces: `tests/theme-tokens.helper.ts` exportando `THEME_TOKENS: string[]` (lista canônica de nomes de token), `TOKEN_BLOCK_SELECTORS: string[]`, `readCss(): string` e `tokenBlock(css: string, selector: string): string` — reutilizados nas Tasks 4 e 7.

- [ ] **Step 1: Escrever o helper e o teste de paridade**

`tests/theme-tokens.helper.ts`: exportar `readCss()` (`readFileSync(resolve(__dirname,'../src/renderer/src/styles.css'),'utf8').replace(/\r\n/g,'\n')`), `tokenBlock(css, selector)` (fatia do `selector {` até o `}` correspondente), e `THEME_TOKENS` com exatamente:

```ts
export const THEME_TOKENS = [
  '--bg-canvas','--grid','--sidebar-bg','--surface','--surface-solid','--surface-muted',
  '--scrim','--dialog-shadow','--sidebar-gradient-start','--sidebar-gradient-end','--border','--border-strong',
  '--text','--text-secondary','--text-tertiary','--accent','--accent-soft','--green','--amber','--red',
  '--note-bg','--note-header','--note-text','--note-border','--terminal-bg','--terminal-fg','--terminal-fg-muted',
  '--terminal-border','--tooltip-bg','--tooltip-text','--shadow-node','--shadow-float',
  '--divider','--rope-stroke','--minimap-bg','--minimap-viewport','--minimap-node',
  '--error-bg','--error-text','--error-border','--portal-icon','--traffic-red','--traffic-yellow','--traffic-green',
  '--on-accent','--hover-fill','--hover-fill-strong','--code-bg','--overlay-strong','--warn-icon',
  '--fs-micro','--fs-sm','--fs-base','--fs-lg','--fs-title','--hit-min'
]
```

`tests/theme-parity.test.ts`: para cada seletor de `TOKEN_BLOCK_SELECTORS` (`:root`, `:root[data-theme="dark"]`, `:root[data-preset="nord"]`, `:root[data-preset="solarized"]`, `:root[data-preset="contrast"]`), extrair as chaves `--x:` e esperar que o conjunto seja exatamente `THEME_TOKENS` (comparar ordenado); também esperar `DATA_PRESET_BLOCKS` com os três presets e ausência de `data-theme="system"` no arquivo.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/theme-parity.test.ts`
Expected: FAIL — presets e tokens novos ausentes.

- [ ] **Step 3: Adicionar os tokens novos ao `:root` e ao dark**

Adicionar em `:root` (claro) com estes valores:

```
--divider: #e5e5e7; --rope-stroke: #8e8e93; --minimap-bg: rgba(0, 0, 0, .78);
--minimap-viewport: rgba(10, 132, 255, .25); --minimap-node: rgba(255, 255, 255, .5);
--terminal-fg: #e5e5e7; --terminal-fg-muted: #8e8e93; --terminal-border: rgba(255, 255, 255, .07);
--error-bg: #fff3f1; --error-text: #a03027; --error-border: #d98880;
--portal-icon: #bf5af2; --traffic-red: #ff5f57; --traffic-yellow: #febc2e; --traffic-green: #28c840;
--note-border: rgba(214, 174, 0, .22); --on-accent: #ffffff;
--hover-fill: rgba(0, 0, 0, .06); --hover-fill-strong: rgba(0, 0, 0, .12);
--code-bg: rgba(0, 0, 0, .07); --overlay-strong: rgba(8, 10, 14, .48); --warn-icon: #a15c00;
--fs-micro: 11px; --fs-sm: 12px; --fs-base: 13px; --fs-lg: 15px; --fs-title: 17px; --hit-min: 24px;
```

Renomear `--sidebar-mint-start/end` para `--sidebar-gradient-start/end` e atualizar o `linear-gradient` da linha ~156. Em `:root[data-theme="dark"]`, sobrescrever: `--divider: rgba(255,255,255,.12)`, `--minimap-bg: rgba(0,0,0,.6)`, `--minimap-viewport: rgba(90,169,255,.28)`, `--minimap-node: rgba(255,255,255,.55)`, `--error-bg: rgba(255,69,58,.14)`, `--error-text: #ff8a80`, `--error-border: rgba(255,105,97,.45)`, `--portal-icon: #d066f5`, `--note-border: rgba(255,214,10,.22)`, `--on-accent: #0a1420`, `--hover-fill: rgba(255,255,255,.08)`, `--hover-fill-strong: rgba(255,255,255,.14)`, `--code-bg: rgba(255,255,255,.10)`, `--overlay-strong: rgba(0,0,0,.55)`, `--warn-icon: #ffd480`, e os tokens que já existiam (manter os valores atuais).

- [ ] **Step 4: Remover o modo `system` do CSS**

Apagar o bloco `@media (prefers-color-scheme: dark) { :root[data-theme="system"] { ... } }` (linhas ~74-102) e os 6 seletores `:root[data-theme="system"] ...` (linhas ~123-193). Substituir cada um pela regra base já existente (as regras `:root[data-theme="dark"] ...` ficam; as de `system` somem).

- [ ] **Step 5: Adicionar os 3 blocos de preset**

Criar, após o bloco dark, `:root[data-preset="nord"] { ... }`, `:root[data-preset="solarized"] { ... }`, `:root[data-preset="contrast"] { ... }`, cada um com **todos** os `THEME_TOKENS` (paridade), usando:

- Nord: `--bg-canvas: #2e3440`, `--surface-solid: #3b4252`, `--surface: rgba(59,66,82,.86)`, `--text: #eceff4`, `--text-secondary: #d8dee9`, `--text-tertiary: #aebacf`, `--accent: #88c0d0`, `--on-accent: #2e3440`, `--border: rgba(255,255,255,.14)`, `--hover-fill: rgba(255,255,255,.08)`, `--grid: #343b47`, `--sidebar-bg: #333b48`.
- Solarized: `--bg-canvas: #fdf6e3`, `--surface-solid: #eee8d5`, `--surface: rgba(238,232,213,.86)`, `--text: #073642`, `--text-secondary: #586e75`, `--text-tertiary: #657b83`, `--accent: #268bd2`, `--on-accent: #ffffff`, `--border: rgba(7,54,66,.16)`, `--grid: #efe8d0`, `--sidebar-bg: #f2ecd8`.
- Alto contraste: `--bg-canvas: #000000`, `--surface-solid: #0a0a0a`, `--surface: rgba(10,10,10,.9)`, `--text: #ffffff`, `--text-secondary: #d0d0d0`, `--text-tertiary: #b8b8b8`, `--accent: #ffd60a`, `--on-accent: #000000`, `--border: rgba(255,255,255,.35)`, `--border-strong: rgba(255,255,255,.6)`, `--grid: #1a1a1a`.

Para os tokens restantes em cada preset, copiar do dark (se preset escuro) ou do claro (se claro) e ajustar apenas o que o teste de contraste (Task 7) reprovar.

- [ ] **Step 6: Reescrever os testes de tema**

`tests/dark-theme.test.ts`: esperar blocos `:root[data-theme="dark"]` e os três `data-preset`, e `expect(css).not.toContain('data-theme="system"')`. `tests/visual-system.test.ts`: manter as asserções atuais; trocar `--sidebar-mint` por `--sidebar-gradient` se o teste citar. Apagar `tests/dark-contrast.test.ts`.

- [ ] **Step 7: Rodar e ver passar**

Run: `npx vitest run tests/theme-parity.test.ts tests/dark-theme.test.ts tests/visual-system.test.ts`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/renderer/src/styles.css tests/theme-tokens.helper.ts tests/theme-parity.test.ts tests/dark-theme.test.ts tests/visual-system.test.ts tests/dark-contrast.test.ts
git commit -m "feat(theme): tokens completos e presets nord, solarized e alto contraste"
```

---

### Task 4: Zero cor literal em propriedades pintadas

**Files:**
- Modify: `src/renderer/src/styles.css` (linhas citadas no Apêndice A do spec)
- Modify: `src/renderer/src/canvas/Minimap.tsx:31-40`
- Create: `tests/theme-token-usage.test.ts`
- Modify: `tests/terminal-theme.test.ts` (só se necessário)

**Interfaces:**
- Consumes: `readCss`, `tokenBlock`, `THEME_TOKENS` (Task 3).
- Produces: nenhuma API nova; classes CSS `.minimap-viewport` e `.minimap-node`.

- [ ] **Step 1: Escrever o teste de uso de tokens**

`tests/theme-token-usage.test.ts`: remover do CSS os blocos de token (`:root`, `[data-theme]`, `[data-preset]`) e varrer linhas que declarem `color`, `background`, `background-color`, `border`, `border-top`, `border-bottom`, `border-left`, `border-right`, `fill`, `stroke` ou `outline` com valor começando em `#` ou `rgba(`/`rgb(`. Esperar lista vazia. Ignorar `box-shadow`, `background-image`, `filter` (cores de sombra/gradiente são neutras e ficam para a Task 5). Incluir a asserção de que `Minimap.tsx` não contém mais `fill="rgba` nem `stroke="#`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/theme-token-usage.test.ts`
Expected: FAIL com as ~20 declarações do Apêndice A.

- [ ] **Step 3: Substituir os literais pelos tokens**

Mapeamento exato:

| Seletor/linha | Antes | Depois |
|---|---|---|
| `.sidebar-traffic-lights .red/.yellow/.green` | `#ff5f57` / `#febc2e` / `#28c840` | `var(--traffic-red)` / `var(--traffic-yellow)` / `var(--traffic-green)` |
| `.toolbar-divider` | `#e5e5e7` | `var(--divider)` |
| `.node-icon.portal` | `#bf5af2` | `var(--portal-icon)` |
| `.terminal-footer` | `#8e8e93` + `rgba(255,255,255,.07)` | `var(--terminal-fg-muted)` + `var(--terminal-border)` |
| `.rope` | `#8e8e93` | `var(--rope-stroke)` |
| `.minimap` | `rgba(0,0,0,.78)` | `var(--minimap-bg)` |
| `.btn-primary` | `color: #fff` | `color: var(--on-accent)` |
| `.compose-error` | `#b42318` | `var(--error-text)` |
| `.guide-callout.warn::before` | `#a15c00` | `var(--warn-icon)` |
| `.awareness-error` | `#d98880` / `#fff3f1` / `#a03027` | `var(--error-border)` / `var(--error-bg)` / `var(--error-text)` |
| `.note.note-node` + header | `rgba(214,174,0,.22/.18)` | `var(--note-border)` (mesmo token nos dois) |
| `.note-preview code` | `rgba(0,0,0,.07)` e dark `rgba(255,255,255,.1)` | `var(--code-bg)` (remover o override dark, que o token já cobre) |
| hovers `rgba(0,0,0,.06)` / `rgba(255,255,255,.08/.12)` | — | `var(--hover-fill)` / `var(--hover-fill-strong)` |
| `.sidebar-plus:hover` `#fff` | — | `var(--surface-solid)` |
| `.preset-card:hover` `#eeeef1` | — | `var(--hover-fill)` |
| `.layers-overlay` `rgba(8,10,14,.48)` | — | `var(--overlay-strong)` |
| `.sidebar-search` `rgba(255,255,255,.6)` / `.sidebar-plus` `rgba(255,255,255,.7)` | — | `var(--surface)` |
| `.workspace-badge` `rgba(0,0,0,.08)` | — | `var(--hover-fill)` (o teste `visual-system` espera exatamente `rgba(0, 0, 0, .08)`; ajustar o teste para `var(--hover-fill)` no mesmo commit) |

- [ ] **Step 4: Tokenizar as cores do minimapa**

Em `Minimap.tsx`, trocar os atributos de cor por classes: `<rect className="minimap-viewport" ... />` e `<rect className="minimap-node" ... />`. Em `styles.css`, adicionar:

```css
.minimap-viewport { fill: var(--minimap-viewport); stroke: var(--accent); }
.minimap-node { fill: var(--minimap-node); }
```

- [ ] **Step 5: Fazer o cursor do terminal seguir o accent**

Em `src/renderer/src/canvas/terminalTheme.ts`, mudar a assinatura para
`terminalOptionsFor(fontSize: number, accent = '#0a84ff'): ITerminalOptions` e devolver
`{ ...terminalOptions, fontSize, theme: { ...TERMINAL_THEME, cursor: accent } }`.
Em `TerminalNode.tsx:40`, passar o accent:
`terminalOptionsFor(useSettings.getState().settings.terminalFontSize, useSettings.getState().settings.accent)`.
Em `tests/terminal-theme.test.ts`, adicionar:
`expect(terminalOptionsFor(13).theme?.cursor).toBe('#0a84ff')` e
`expect(terminalOptionsFor(13, '#ff0000').theme?.cursor).toBe('#ff0000')`.

- [ ] **Step 6: Rodar e ver passar**

Run: `npx vitest run tests/theme-token-usage.test.ts tests/visual-system.test.ts tests/terminal-theme.test.ts`
Expected: PASS (ajustar a asserção do `.workspace-badge` conforme Step 3).

- [ ] **Step 7: Commit**

```bash
git add src/renderer/src/styles.css src/renderer/src/canvas/Minimap.tsx src/renderer/src/canvas/terminalTheme.ts src/renderer/src/canvas/TerminalNode.tsx tests/theme-token-usage.test.ts tests/visual-system.test.ts tests/terminal-theme.test.ts
git commit -m "refactor(theme): remover cores literais e ligar cursor do terminal ao accent"
```

---

### Task 5: Escala tipográfica e alvos de 24px

**Files:**
- Modify: `src/renderer/src/styles.css`
- Create: `tests/ui-sizing.test.ts`

**Interfaces:**
- Consumes: tokens `--fs-*` e `--hit-min` (Task 3).
- Produces: nenhuma API.

- [ ] **Step 1: Escrever o teste de tamanho**

`tests/ui-sizing.test.ts`:
- Falhar se qualquer `font-size` numérico em px for menor que 11.
- Para os seletores `.node-close`, `.portal-button`, `.sidebar-panel`, `.layers-close`, `.layers-action`, `.vault-tree-twisty`, exigir `min-width`/`min-height` ou `width`/`height` ≥ 24 no bloco da regra.
- Exigir que `--fs-micro` seja `11px` e `--hit-min` seja `24px`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/ui-sizing.test.ts`
Expected: FAIL — 80 `font-size` abaixo de 11 e 6 alvos pequenos.

- [ ] **Step 3: Aplicar o mapa tipográfico**

No CSS: 9px, 9.5px, 10px, 10.5px → `var(--fs-micro)` (11px). Onde o texto for de leitura (`.settings-hint`, `.empty-hint`, `.workspace-node-empty`, `.layers-hint`, `.awareness-hint`, `.palette-item-hint`, `.chat-help`, `.guide-nav-copy small`, `.note-column-hint`) usar `var(--fs-sm)` (12px). Corpo (`font-size: 13px` do `:root`) permanece. Títulos de seção em 11px sobem para `var(--fs-sm)` com `font-weight: 600`. Verificar visualmente que nenhum painel ganhou scroll horizontal (Step 6).

- [ ] **Step 4: Corrigir os alvos**

`.node-close`, `.portal-button`, `.sidebar-panel`, `.layers-close`, `.layers-action` → `width: var(--hit-min); height: var(--hit-min);` mantendo `border-radius` e ícone. `.vault-tree-twisty` → `min-width: var(--hit-min)`. Onde aumentar a caixa empurrar o layout, compensar com `margin: -2px` no eixo correspondente.

- [ ] **Step 5: Rodar e ver passar**

Run: `npx vitest run tests/ui-sizing.test.ts tests/visual-system.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/renderer/src/styles.css tests/ui-sizing.test.ts
git commit -m "style(ui): piso de 11px na tipografia e alvos de 24px"
```

---

### Task 6: Seletor de temas, accent e editor personalizado

**Files:**
- Modify: `src/renderer/src/canvas/SettingsDialog.tsx:1-120, 277-294`
- Modify: `src/renderer/src/canvas/commands.ts:52`
- Modify: `src/renderer/src/styles.css` (seção de configurações)
- Modify: `tests/settings-dialog.test.ts`

**Interfaces:**
- Consumes: `ThemePresetId`, `CustomThemeTokens`, `DEFAULT_CUSTOM_THEME`, `useSettings`, `applyTheme` (Tasks 1-2).
- Produces: componente interno `ThemePicker` (mesmo arquivo) sem export público.

- [ ] **Step 1: Atualizar o teste do diálogo**

Em `tests/settings-dialog.test.ts`, adicionar: o HTML contém os rótulos `Claro`, `Escuro`, `Nord`, `Solarized`, `Alto contraste`, `Personalizado`; contém um botão com `aria-pressed="true"` para o preset ativo; contém `id="settings-accent"` e o texto `Seguir o tema do sistema`; `autofocus=""` continua presente (no primeiro cartão).

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run tests/settings-dialog.test.ts`
Expected: FAIL — o select antigo não tem cartões nem accent.

- [ ] **Step 3: Substituir o select por cartões**

Na seção "Aparência": trocar o import de `ThemeMode` por `ThemePresetId`; manter um rótulo
visível com o texto exato `Tema` (o teste `settings-dialog.test.ts` procura essa palavra);
`themeRef` passa a `useRef<HTMLButtonElement | null>`; renderizar `THEME_OPTIONS` (const local
no arquivo) com `{ id, label, base, swatch: [canvas, surface, text], accent }`:

```ts
const THEME_OPTIONS: Array<{ id: ThemePresetId; label: string; accent: string }> = [
  { id: 'light', label: 'Claro', accent: '#0a84ff' },
  { id: 'dark', label: 'Escuro', accent: '#5aa9ff' },
  { id: 'nord', label: 'Nord', accent: '#88c0d0' },
  { id: 'solarized', label: 'Solarized', accent: '#268bd2' },
  { id: 'contrast', label: 'Alto contraste', accent: '#ffd60a' },
  { id: 'custom', label: 'Personalizado', accent: settings.accent }
]
```

Cada cartão é `<button type="button" aria-pressed={settings.preset === id} onClick={...}>`; o clique faz `setSettings({ preset: id, followSystem: false, accent: option.id === 'custom' ? settings.accent : option.accent })`. O primeiro cartão recebe `autoFocus` e `ref={themeRef}` (o efeito de foco usa `.focus()`).

Abaixo da grade: checkbox `id="settings-follow-system"` com label "Seguir o tema do sistema"; ao marcar, `setSettings({ followSystem: true, preset: 'light' })`; cartões de `nord/solarized/contrast/custom` ficam `disabled` quando `followSystem` é verdadeiro.

Campo accent: `<input id="settings-accent" type="color" value={settings.accent} onChange={(e) => setSettings({ accent: e.target.value })} />` + botão "Restaurar padrão do preset" que aplica o accent de `THEME_OPTIONS` do preset atual.

Editor personalizado (renderizado só quando `settings.preset === 'custom'`): select `Base` (`light`/`dark`), cinco `<input type="color">` com ids `settings-custom-canvas`, `-surface`, `-text`, `-text-secondary`, `-border`, ligados a `settings.custom` via `setSettings({ custom: { ...settings.custom, [campo]: value } })`.

Em `commands.ts:52`, manter `id: 'settings-theme'` e trocar o hint para
`'Escolher tema, cor de destaque ou tema personalizado'`, removendo `'system'` de keywords e
acrescentando `'nord'`, `'solarized'`, `'contraste'`, `'accent'`.

- [ ] **Step 4: Estilizar a grade**

Adicionar em `styles.css`: `.theme-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }`, `.theme-card` com borda `var(--border)`, fundo `var(--surface)`, padding 8, `border-radius: var(--radius-control)`, `:focus-visible` com `outline: 2px solid var(--accent)`, `.theme-card[aria-pressed="true"] { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }`, `.theme-swatch` (3 quadradinhos de 12px) e `.theme-card:disabled { opacity: .45; cursor: not-allowed; }`. Estilos novos só usam tokens existentes (o teste da Task 4 roda de novo no Step 5).

- [ ] **Step 5: Rodar e ver passar**

Run: `npx vitest run tests/settings-dialog.test.ts tests/theme-token-usage.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/renderer/src/canvas/SettingsDialog.tsx src/renderer/src/styles.css tests/settings-dialog.test.ts
git commit -m "feat(theme): seletor de temas, accent e editor personalizado"
```

---

### Task 7: Contraste AA automatizado

**Files:**
- Create: `tests/theme-contrast.helper.ts`
- Create: `tests/theme-contrast.test.ts`
- Modify: `src/renderer/src/styles.css` (só valores reprovados)

**Interfaces:**
- Consumes: `readCss`, `tokenBlock` (Task 3).
- Produces: `contrastRatio(a: string, b: string): number`, `resolveToken(block: string, name: string): string`, `parseColor(value: string): [number, number, number] | null`.

- [ ] **Step 1: Escrever o helper de contraste**

`tests/theme-contrast.helper.ts`: `parseColor` aceita `#rgb`, `#rrggbb`, `rgba(r,g,b,a)` (ignora alpha) e devolve RGB 0-255; `contrastRatio` aplica a fórmula WCAG ((L1+0.05)/(L2+0.05)); `resolveToken` procura `--name:` no bloco e cai no `:root` quando ausente (herança de preset para base).

- [ ] **Step 2: Escrever o teste de contraste**

`tests/theme-contrast.test.ts`: para cada um dos 5 blocos (`:root`, dark, nord, solarized, contrast), verificar os pares e mínimos:

| Par | Mínimo |
|---|---|
| `--bg-canvas` × `--text` | 4.5 |
| `--bg-canvas` × `--text-secondary` | 4.5 |
| `--bg-canvas` × `--text-tertiary` | 4.5 |
| `--surface-solid` × `--text-tertiary` | 4.5 |
| `--terminal-bg` × `--terminal-fg` | 4.5 |
| `--accent` × `--on-accent` | 4.5 |
| `--error-bg` × `--error-text` | 4.5 |
| `--border` × `--bg-canvas` | 1.5 (separação visível, não texto) |

Mensagem de erro deve nomear bloco, par e razão obtida.

- [ ] **Step 3: Rodar e ver falhar**

Run: `npx vitest run tests/theme-contrast.test.ts`
Expected: FAIL em pelo menos `--text-tertiary` do escuro (valor atual `#7c8592` fica ~4.35 sobre `--surface-solid` `#1c2028`).

- [ ] **Step 4: Ajustar os tokens reprovados**

Subir `--text-tertiary` do dark para `#9aa3b0` (e o mesmo no bloco nord se reprovar) e repetir até o teste passar. Não alterar `--text`/`--text-secondary` já aprovados. Se `--accent × --on-accent` reprovar em algum preset, ajustar `--on-accent` para `#000000` (fundos claros) ou `#ffffff` (fundos escuros), nunca o accent.

- [ ] **Step 5: Rodar e ver passar**

Run: `npx vitest run tests/theme-contrast.test.ts`
Expected: PASS nos 5 blocos.

- [ ] **Step 6: Commit**

```bash
git add tests/theme-contrast.helper.ts tests/theme-contrast.test.ts src/renderer/src/styles.css
git commit -m "test(theme): contraste WCAG AA em todos os presets"
```

---

### Task 8: Verificação final e screenshots

**Files:**
- Modify: `CHANGELOG.md` (seção Unreleased)
- No código de produção novo.

**Interfaces:**
- Consumes: tudo.
- Produces: evidência de verificação.

- [ ] **Step 1: Rodar a suíte completa e o typecheck**

Run: `npm run typecheck`
Expected: sem erros.

Run: `npx vitest run`
Expected: todos os arquivos passando (incluindo `settings-effects.test.ts`, `command-palette.test.ts`, `guide-dialog.test.ts`).

- [ ] **Step 2: Build do renderer**

Run: `npx electron-vite build`
Expected: `out/renderer/theme-init.js` existe e `out/renderer/index.html` referencia o arquivo com caminho relativo que funciona em `file://`.

- [ ] **Step 3: Passada manual de screenshots**

Run: `npm run dev` (ou `npm start` se já houver build). Em `Configurações → Aparência`, capturar 6 telas em 1280×800: Claro, Escuro, Nord, Solarized, Alto contraste, Personalizado (base escura). Confirmar em cada uma: sem flash ao trocar, texto legível, nenhum painel com scroll horizontal novo, botões de fechar/portal com 24px, terminal legível. Salvar em `docs/superpowers/specs/assets/2026-12-10-themes/` (criar a pasta).

- [ ] **Step 4: Atualizar o CHANGELOG**

Adicionar em `CHANGELOG.md` sob "Unreleased": sistema de temas com presets, accent configurável, tema personalizado, escala de 11px, alvos de 24px, contraste AA testado.

- [ ] **Step 5: Commit**

```bash
git add CHANGELOG.md docs/superpowers/specs/assets/2026-12-10-themes
git commit -m "chore(theme): verificação final e capturas dos presets"
```
