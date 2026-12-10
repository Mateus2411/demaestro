# Demaestro — Sistema de temas, cores e revisão de interface

Data: 2026-12-10
Status: aguardando aprovação
Branch/worktree: `feat/theme-system` em `.worktrees/theme-system` (base: `master` @ 273960b)

## 1. Intenção e por quê

O app tem hoje só Claro/Escuro e um terceiro modo "Sistema" que não é um tema, é uma
preferência: ele repete à mão os mesmos ~38 tokens do tema escuro dentro de um
`@media (prefers-color-scheme: dark)`. As duas cópias já divergiram, e o CSS carrega
37 seletores `[data-theme="system"]` só para compensar. É a origem da sensação de
"meio estranho".

O pedido do usuário: um sistema de temas e cores de verdade (não só dois modos),
com presets, e uma revisão de tamanho de interface, código e amigabilidade.

Decisões já tomadas pelo usuário:
- Escopo **C**: presets prontos + tema personalizado, além de Claro/Escuro.
- Abordagem **híbrida** (CSS para paletas base/presets estáticos; runtime só para accent e tema personalizado).
- Presets: **Claro, Escuro, Nord (escuro), Solarized (claro), Alto contraste, Personalizado**.
- Correções de segurança ficam em **patch separado** (fora deste spec).

## 2. Estado atual (evidência)

| Fato | Onde |
|---|---|
| ~38 tokens em `:root`, paleta escura duplicada em `[data-theme="dark"]` e no `@media` de `system` | `src/renderer/src/styles.css:1-102` |
| 37 seletores `[data-theme="system"]` para compensar a duplicação | `styles.css:104-193` |
| 46 declarações de cor literais fora dos blocos de token (divisor `#e5e5e7`, erro `#fff3f1/#a03027`, minimapa `rgba(0,0,0,.78)`, corda `#8e8e93`, semáforo `#ff5f57/#febc2e/#28c840`) | `styles.css` (ver Apêndice A) |
| ~80 `font-size` abaixo de 12px, mínimo 9px | `styles.css` (ver Apêndice B) |
| Alvos de clique de 20–22px em 4 controles | `styles.css` (ver Apêndice C) |
| Tema aplicado por `dataset.theme` + `colorScheme` + `--grid-opacity` | `src/renderer/src/settings.ts:15-20` |
| Settings persistidos em `settings.json` via `normalizeSettings` | `src/main/settings.ts`, `src/shared/settings.ts` |
| Renderer carrega settings e chama `applyTheme` | `src/renderer/src/App.tsx:179-200` |
| Testes dependem de `data-theme="system"` e de `#0a1420` | `tests/dark-theme.test.ts`, `tests/dark-contrast.test.ts` |
| Mobile tem CSS próprio (85 linhas), só tema claro, corpo 14px | `mobile/src/styles.css` |
| Cores de canvas/SVG fixas em TSX | `canvas/Minimap.tsx:31`, `canvas/Connections.tsx`, `canvas/terminalTheme.ts` |

## 3. Goals

1. Modelo de tema com 6 opções: Claro, Escuro, Nord, Solarized, Alto contraste, Personalizado.
2. "Seguir o sistema" deixa de ser um tema e vira um **toggle** que resolve a base (claro/escuro) em runtime, seguindo mudanças do SO ao vivo.
3. Cor de destaque (accent) configurável, com derivação automática de `--accent-soft`/hover.
4. Toda cor da UI vinda de token; zero literal fora dos blocos de token (teste automatizado).
5. Contraste WCAG AA verificado por teste (4.5:1 texto normal, 3:1 texto grande/UI) nos pares críticos.
6. Escala tipográfica com piso de 11px para micro-rótulos e 12px para UI secundária; nada de 9/9.5px.
7. Alvo mínimo de 24×24px para controles interativos.
8. Boot sem flash de tema errado; sem FOUC.
9. Persistência dos novos campos com validação (whitelist + hex válido) e migração dos settings antigos.

## 4. Non-goals

- Correções de segurança (patch 2: mascarar `cloudToken` em `settings:load`, criptografia em repouso, default de `allowedOrigins`).
- Redesenho de layout, novos componentes ou mudança de fluxo de trabalho.
- Temas por imagem/wallpaper, temas animados, ou sincronização de tema com a nuvem.
- Editor de tema no mobile (mobile fica fora deste patch; ver §10).

## 5. Anti-goals

- Um preset que exige duplicar 38 variáveis à mão.
- Flash de tema errado no boot ou "piscada" ao trocar.
- Quebrar os testes atuais deletando `system` sem intenção declarada.
- "Tema novo" que só troca o accent e mantém texto ilegível.
- Aumentar fontes e criar overflow/truncamento em painéis densos.

## 6. Constraints

- Electron 45 / Chromium ~134: `color-mix()` e `:focus-visible` disponíveis.
- Sem preprocessador CSS e sem novas dependências.
- `settings.json` é a única persistência; `normalizeSettings` sanitiza tudo.
- Testes Vitest leem o CSS como texto — o contrato de tokens precisa ser verificável por regex.
- Windows como alvo primário de build.
- Arquivo de estilos único (`styles.css`, 1274 linhas): mantido único, reorganizado por seções (decisão do builder, ver §11).

## 7. Abordagens consideradas

**A) Paletas 100% em CSS (`data-theme` por preset).** Cada tema é um bloco de ~38 variáveis.
Simples e sem JS, mas cada tema novo é uma cópia; tema personalizado fica inviável sem gerar
CSS; a divergência entre cópias volta. Rejeitada.

**B) Registro de temas em TypeScript aplicando variáveis em runtime.** Fonte única de verdade,
editor de tema natural, contraste validável em código. Mas pinta tarde (FOUC no boot), exige
fallback em CSS de qualquer forma e põe JS no caminho crítico. Rejeitada como base.

**C) Híbrida (escolhida).** Claro, Escuro, Nord, Solarized e Alto contraste são blocos CSS
estáticos (pintam no primeiro frame, testáveis por regex). Apenas **accent** e **tema
personalizado** são aplicados em runtime como variáveis inline no `:root`. "Sistema" resolve
para claro/escuro em runtime.

Trade-off aceito: um pouco de lógica no renderer para accent/custom e para acompanhar o SO;
em troca, zero duplicação de paleta e boot sem flash.

## 8. Design

### 8.1 Modelo de dados

```ts
// src/shared/types.ts
export type ThemePresetId = 'light' | 'dark' | 'nord' | 'solarized' | 'contrast' | 'custom'

export interface CustomThemeTokens {
  base: 'light' | 'dark'   // escolha explícita no editor (não inferida)
  bgCanvas: string         // hex → --bg-canvas
  surface: string          // hex → --surface
  text: string             // hex → --text
  textSecondary: string    // hex → --text-secondary
  border: string           // hex → --border
}

export interface ThemeSettings {
  preset: ThemePresetId
  accent: string                 // hex #rrggbb
  followSystem: boolean          // substitui o modo "system"
  custom?: CustomThemeTokens     // obrigatório só quando preset === 'custom'
}
```

Migração em `normalizeSettings`:
- `theme: 'light'|'dark'` → `{ preset: 'light'|'dark', followSystem: false }`.
- `theme: 'system'` → `{ preset: 'light', followSystem: true }` (base resolvida em runtime).
- Campo novo inválido volta ao default; `custom` só é aceito com 5 hex válidos.
- Campos legados são removidos do objeto salvo (sem `theme` residual).

Defaults: `{ preset: 'light', accent: '#0a84ff', followSystem: false }`.

### 8.2 Aplicação do tema

```
applyTheme(settings):
  base = settings.followSystem ? matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
                                : settings.preset === 'custom' ? settings.custom.base
                                : settings.preset === 'dark' || settings.preset === 'nord' || settings.preset === 'contrast' ? 'dark'
                                : 'light'
  root.dataset.theme  = base                      // 'light' | 'dark'
  root.dataset.preset = settings.preset           // 'light' | 'dark' | 'nord' | 'solarized' | 'contrast' | 'custom'
  root.style.setProperty('--accent', settings.accent)
  if preset === 'custom': escreve os 5 tokens custom como variáveis inline
  else: remove variáveis inline de custom
  root.style.colorScheme = base
```

`followSystem` é **exclusivo** com os presets de paleta fixa: ligar o toggle força o preset para
`light` (base resolvida em runtime) e desabilita os cartões Nord/Solarized/Alto contraste/
Personalizado; escolher um desses cartões desliga o toggle automaticamente. Isso evita
combinações sem sentido (ex.: "seguir o sistema" + "Nord", que é só escuro).

O tema personalizado **não** infere a base pela luminância: o editor tem um seletor explícito
"Base: Claro/Escuro", salvo em `custom.base` e usado para `data-theme`/`colorScheme`. Tokens
não editáveis (`--surface-muted`, `--text-tertiary`, `--border-strong`, `--sidebar-*`,
`--terminal-*`, sombras) herdam da base escolhida.

`data-theme` deixa de ter `system`; o bloco `@media` e os 37 seletores `[data-theme="system"]`
são removidos. Um listener de `matchMedia('(prefers-color-scheme: dark)')` chama `applyTheme`
quando `followSystem` está ligado.

Ordem de precedência de cor: `inline custom` > `[data-preset="X"]` > `[data-theme="dark"]` > `:root` (claro).

### 8.3 Contrato de tokens

Três camadas, documentadas no topo do CSS:

1. **Semânticos** (já existentes): `--bg-canvas`, `--grid`, `--sidebar-bg`, `--surface`,
   `--surface-solid`, `--surface-muted`, `--scrim`, `--dialog-shadow`, `--border`,
   `--border-strong`, `--text`, `--text-secondary`, `--text-tertiary`, `--accent`,
   `--accent-soft`, `--green`, `--amber`, `--red`, `--note-bg`, `--note-header`,
   `--note-text`, `--terminal-bg`, `--tooltip-bg`, `--tooltip-text`, `--shadow-node`,
   `--shadow-float`, `--radius-*`, `--font`, `--mono`.
2. **Novos** (cobrem os literais do Apêndice A):
   `--divider`, `--terminal-fg`, `--terminal-border`, `--rope-stroke`, `--minimap-bg`,
   `--minimap-viewport`, `--error-bg`, `--error-text`, `--error-border`, `--portal-icon`,
   `--traffic-red`, `--traffic-yellow`, `--traffic-green`, `--note-border`,
   `--on-accent`, `--hover-fill`, `--hover-fill-strong`, `--sidebar-gradient-start`,
   `--sidebar-gradient-end`, `--warn-icon`, `--overlay-strong`.
3. **Sizing**: `--fs-micro: 11px`, `--fs-sm: 12px`, `--fs-base: 13px`, `--fs-lg: 15px`,
   `--fs-title: 17px`, `--hit-min: 24px`.

`--accent-soft` passa a ser derivado: `color-mix(in srgb, var(--accent) 12%, transparent)`
(com fallback estático declarado antes). `--on-accent` é definido por preset (texto sobre o accent).

### 8.4 Presets

| Preset | Base | Canvas | Superfície | Texto | Accent |
|---|---|---|---|---|---|
| Claro | light | `#ffffff` | `#ffffff` | `#1d1d1f` | `#0a84ff` |
| Escuro | dark | `#111318` | `#1c2028` | `#eef1f5` | `#5aa9ff` |
| Nord | dark | `#2e3440` | `#3b4252` | `#eceff4` | `#88c0d0` |
| Solarized | light | `#fdf6e3` | `#eee8d5` | `#073642` | `#268bd2` |
| Alto contraste | dark | `#000000` | `#0a0a0a` | `#ffffff` | `#ffd60a` |
| Personalizado | derivado | do usuário | do usuário | do usuário | do usuário |

Paletas oficialmente citadas (Nord, Solarized) usam seus hex canônicos; ajustes de
`--text-secondary`/`--text-tertiary` devem manter AA (ver §8.5).

Cada bloco `[data-preset="..."]` define o **conjunto completo** de tokens semânticos, não um
delta — a cascata fica óbvia e o helper de contraste não precisa inventar herança. Para impedir
a divergência que motivou este spec, um teste de paridade exige que todos os blocos de preset
definam exatamente o mesmo conjunto de chaves.

Selecionar um cartão de preset aplica **preset + accent padrão daquele preset** (o cartão
representa um visual completo). Editar o accent depois disso mantém o preset e marca o accent
como override salvo; o botão "Restaurar padrão do preset" volta ao accent do preset.

### 8.5 Contraste

Novo helper de teste `tests/theme-contrast.helper.ts` calcula razão WCAG a partir dos tokens
extraídos do CSS (parse dos blocos `:root`, `[data-theme="dark"]`, `[data-preset=...]`).

Pares obrigatórios:

| Par | Mínimo |
|---|---|
| canvas × text | 4.5 |
| canvas × text-secondary | 4.5 |
| surface × text-tertiary | 4.5 (texto pequeno) |
| terminal-bg × terminal-fg | 4.5 |
| accent × on-accent | 4.5 |
| error-bg × error-text | 4.5 |
| borda/UI (border × surface) | 3.0 |

Ajuste já decidido: `--text-tertiary` do tema escuro sobe para um valor que passe 4.5:1
sobre `--surface` (ex.: `#9aa3b0`, a confirmar pelo teste, não por olho).

### 8.6 UI: seletor de tema

`SettingsDialog` → seção Aparência vira:
- Grade de 6 cartões (2×3), cada um com 3 amostras (canvas, superfície, accent), nome e
  anel de foco. Teclado: setas navegam, Enter aplica. Aplicação é **live preview**.
- Linha separada: checkbox **"Seguir o tema do sistema"** (não é cartão).
- Campo de accent: `<input type="color">` + botão "Restaurar padrão do preset".
- Seção **Personalizado** (expandida só quando o cartão Personalizado está ativo):
  5 seletores de cor + botão "Restaurar".
- Botão "Restaurar padrão" no rodapé da seção.

O cartão ativo usa `--accent` para o anel; nada de `window.prompt`.

### 8.7 Tipografia e alvos

Mapa aplicado no CSS (Apêndice B foi a lista completa):
- 9px / 9.5px / 10px / 10.5px → **11px** (micro-rótulos, badges, kbd, hints).
- 11px → **12px** quando for texto de leitura (hints, descrições); 11px permanece só em
  badges/contadores de 1–2 caracteres.
- Corpo segue 13px; títulos de seção 12px semibold + letter-spacing.

Alvos (Apêndice C): `.node-close`, `.portal-button`, `.sidebar-panel`, `.layers-close`,
`.layers-action` → área de toque 24×24 via padding/`::before`, mantendo o ícone visual atual.

### 8.8 Canvas, SVG e terminal

- `Minimap.tsx`: `fill`/`stroke` passam a `currentColor`/classe CSS (`--minimap-bg`,
  `--minimap-viewport`), em vez de literais.
- `Connections.tsx`: corda usa `stroke: var(--rope-stroke)` via classe.
- `terminalTheme.ts`: o terminal continua **sempre escuro** (decisão existente), inclusive em
  Claro/Solarized; o cursor segue `--accent`. Contrato mantido: `terminalOptionsFor(preset)`
  continua exportado com a mesma assinatura e `TERMINAL_THEME` continua existindo; a função
  ganha parâmetro opcional `{ accent?: string }` só para o cursor. Nada muda para quem já chama.
- `PRESETS` (cores dos agentes) permanece como dado de domínio, mas ganha contraste mínimo
  contra superfície; documentado como "cores de identidade, não de tema".

### 8.9 Testes

- `tests/dark-theme.test.ts` reescrito: paletas em blocos próprios, `data-theme` só
  `light|dark`, presets presentes, `system` ausente.
- `tests/dark-contrast.test.ts` substituído por `tests/theme-contrast.test.ts` com cálculo real.
- Novo `tests/theme-tokens.test.ts`: nenhum literal de cor fora dos blocos de token
  (regex sobre o CSS, excluindo as seções de definição).
- Novo `tests/theme-settings.test.ts`: migração `theme` → `{preset, followSystem}`, rejeição
  de preset/hex inválidos, round-trip de `custom`.
- Novo `tests/ui-sizing.test.ts`: nenhum `font-size` < 11px; alvos interativos ≥ 24px (lista
  explícita de seletores).
- `tests/settings.test.ts` atualizado para os novos defaults.
- Novo `tests/theme-parity.test.ts`: todos os blocos `[data-preset]` definem o mesmo conjunto
  de tokens; nenhum preset tem chave faltando em relação a `:root`.
- Novo `tests/theme-init.test.ts`: o script de boot aplica atributos válidos a partir do cache e
  não lança quando o cache está ausente/corrompido.

### 8.10 Boot sem flash (mecanismo)

`applyTheme` espelha o estado resolvido em `localStorage` (`demaestro.theme` =
`{ theme, preset, accent }`). Um script **síncrono e sem dependências**, `src/renderer/theme-init.js`,
carregado no `index.html` antes do bundle (script clássico, não módulo), lê esse cache e escreve
`data-theme`, `data-preset` e `--accent` no `document.documentElement` antes do primeiro paint.
Se o cache faltar ou estiver corrompido, o script não faz nada e o app cai no default do CSS.

Não se usa `ipcRenderer.sendSync` nem inline script (CSP): arquivo próprio + `<script src>`
resolvem o flash sem tocar no preload nem no contrato de IPC. O `applyTheme` normal reconcilia
o estado quando os settings chegam do main.

## 9. Critérios de aceite

1. Os 6 presets renderizam sem flash e sem reload; trocar de preset é instantâneo.
2. Com "Seguir o sistema" ligado, mudar o tema do SO troca a base ao vivo; desligar fixa.
3. Todos os pares da §8.5 passam AA no teste; o teste falha se alguém regredir.
4. Nenhum literal de cor fora dos blocos de token.
5. Nenhum `font-size` abaixo de 11px; nenhum alvo interativo abaixo de 24×24.
6. `npm run typecheck` e `npm test` verdes.
7. Screenshots dos 6 temas (janela 1280×800) anexados para revisão visual.
8. `settings.json` antigo abre sem perda e é migrado uma única vez.

## 10. Fora deste patch

- **Patch 2 — segurança** (branch própria): `settings:load` sem `cloudToken`; criptografia do
  token em repouso; revisão do default `allowedOrigins: ['*']`; validação de `page:attach`.
- **Patch 3 — mobile**: aplicar o mesmo contrato de tokens no `mobile/src/styles.css` e
  light/dark automático.
- Aumento geral de densidade/zoom da UI além da escala acima.

## 11. Decisões deixadas ao builder

- Manter `styles.css` único (recomendado, para não quebrar os testes que leem o arquivo) ou
  dividir em `@import`; se dividir, atualizar os testes.
- Valores exatos de `--text-secondary`/`--text-tertiary` por preset, desde que o teste de
  contraste passe (usar o teste, não o olho).
- Nome final dos tokens novos e se `--sidebar-mint-*` é renomeado para
  `--sidebar-gradient-*` (recomendado).
- Ordem de execução: tokens/CSS → settings/migração → applyTheme/seletor → testes →
  passada de screenshots.

## 12. Riscos

| Risco | Mitigação |
|---|---|
| Aumentar fontes quebra painéis densos | passada de screenshots + `text-overflow: ellipsis` onde já existe |
| `color-mix` indisponível em algum alvo | declarar fallback estático antes da linha com `color-mix` |
| Cores de SVG não leem variável CSS | usar `currentColor` + classe, nunca atributo hex |
| Migração de settings corromper JSON antigo | teste de round-trip + fallback para defaults |
| Testes baseados em texto do CSS ficarem frágeis | centralizar asserções em helpers de parse |

## Apêndice A — literais de cor fora dos tokens (verificado)

`styles.css`: 268 (`#e5e5e7`), 319 (`#bf5af2`), 354 (`#8e8e93`), 423 (`#8e8e93`),
475 (`rgba(0,0,0,.78)`), 521/1200 (`#fff` sobre accent), 656 (`#b42318`), 1240 (`#a15c00`),
1161 (`#d98880`/`#fff3f1`/`#a03027`), 166–168 (`#ff5f57`/`#febc2e`/`#28c840`), além de
~33 `rgba()` de hover/scrim que devem virar tokens (`--hover-fill`, `--overlay-strong`, etc.).
`Minimap.tsx:31` tem `#0a84ff` e `rgba(10,132,255,.25)` no SVG.

## Apêndice B — tipografia abaixo de 12px (verificado)

Contagem: 80 declarações. Menores valores por seletor:
`layers-node-z` e `awareness-field span` 9px; `note-column-count` e `palette-kbd` 9.5px;
`workspace-path`, `workspace-badge`, `terminal-footer`, `zoom-value`, `preset-command`,
`workspace-item-meta`, `note-column-hint`, `layers-hint`, `chat-role` 10px–10.5px;
dezenas de 11px em hints, labels e metadados.

## Apêndice C — alvos de clique abaixo de 24px (verificado)

`.node-close` 20×20 (`:331`), `.portal-button` 22×22 (`:408`), `.sidebar-panel` 22×22 (`:187`),
`.layers-close`/`.layers-action` 22×22 (`:1012`), `.vault-tree-twisty` 20px de largura (`:853`).

## Apêndice D — auditoria do Nemotron (verificada parcialmente)

Achados confirmados: `settings:load` devolve `cloudToken` (`src/main/index.ts:65`);
`allowedOrigins: ['*']` por default (`src/shared/types.ts:50`); `cloudToken` em texto puro
(`src/main/settings.ts:24`); cores fixas (Apêndice A).

Descartados após verificação: "race/TDZ em `waitForIdle`" (falso — as consts são declaradas
antes do `finish()` da linha 184); "path traversal por symlink" (exagerado — `isSafeVaultPath`
bloqueia `..`/absoluto/`\`/NUL/dotfiles; resta TOCTOU local); "contraste 3.2:1" (número errado;
real ≈ 4.3–4.9).

Segurança fica no patch 2; não bloqueia este trabalho.

## Apêndice E — respostas ao builder check (decisões do autor)

O check apontou 7 lacunas. Todas foram resolvidas aqui, sem depender do usuário:

1. **Boot sem flash** → `theme-init.js` síncrono + cache em `localStorage` (não `sendSync`,
   não inline script). §8.10.
2. **Accent ao trocar preset** → o cartão aplica preset + accent padrão; edição posterior é
   override salvo; "Restaurar" volta ao accent do preset. §8.4.
3. **Base do tema personalizado** → seletor explícito Claro/Escuro (`custom.base`), não
   inferência por luminância. §8.1 e §8.2.
4. **Mapeamento dos 5 tokens custom** → `bgCanvas→--bg-canvas`, `surface→--surface`,
   `text→--text`, `textSecondary→--text-secondary`, `border→--border`; o resto herda da base. §8.2.
5. **Blocos de preset** → conjunto completo de tokens (não delta), com teste de paridade. §8.4.
6. **API do terminal** → `terminalOptionsFor(preset)` preservada; parâmetro opcional
   `{ accent }` só para o cursor; terminal sempre escuro; `TERMINAL_THEME` mantido. §8.8.
7. **`followSystem` × preset** → exclusivos: ligar o toggle força `light` e desabilita os
   presets de paleta fixa; escolher preset desliga o toggle. §8.2.
