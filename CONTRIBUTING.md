# Contribuindo com o Demaestro

Obrigado pelo interesse! O Demaestro é um workspace espacial para agentes de IA
no Windows, feito em Electron + React + TypeScript. Este guia cobre o ambiente,
o fluxo de trabalho, os testes e o que esperamos de um pull request.

Ao participar, você concorda com o [Código de Conduta](CODE_OF_CONDUCT.md).

## Requisitos

- Windows 10/11 x64
- Node.js 24 ou superior
- Git
- Opcional: um CLI de agente no `PATH` (Claude Code, Codex, Gemini CLI ou
  OpenCode) para testar os fluxos de terminal

## Preparando o ambiente

```powershell
git clone https://github.com/Mateus2411/demaestro.git
cd demaestro
npm install
npm run dev
```

> `npm ci` pode falhar ao recompilar o `node-pty` neste ambiente. Se acontecer,
> use `npm install`. Para rodar apenas verificação de tipos e testes sem baixar
> os binários nativos, use `npm install --ignore-scripts`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Abre o app em modo desenvolvimento com recarga |
| `npm run typecheck` | Verifica os projetos TypeScript (Node e Web) |
| `npm test` | Roda a suíte do Vitest uma vez |
| `npm run test:watch` | Roda os testes em modo watch |
| `npm run build` | Gera o instalador NSIS em `dist/` |
| `npm run build:dir` | Gera o app descompactado em `dist/win-unpacked/` |
| `npm run build:mobile` | Gera a PWA mobile em `mobile/` |
| `npm run publish:release` | Publica um instalador no servidor de releases local |

## Fluxo de trabalho

1. Abra uma issue descrevendo o problema ou a proposta antes de mudanças grandes.
2. Crie uma branch a partir de `master` com um nome curto e descritivo:
   `feat/nome-curto`, `fix/nome-curto` ou `docs/nome-curto`.
3. Faça commits pequenos e coesos, em português, no padrão
   [Conventional Commits](https://www.conventionalcommits.org/pt-br/):
   `feat:`, `fix:`, `refactor:`, `test:`, `docs:` ou `chore:`.
4. Adicione ou atualize testes para o comportamento alterado.
5. Rode `npm run typecheck` e `npm test` antes de abrir o PR.
6. Abra o pull request preenchendo o template e explique o **porquê** da mudança.

### Certificado de origem (DCO)

Não exigimos CLA. Em vez disso, cada commit deve conter o sinal de origem:

```powershell
git commit -s -m "fix: corrigir foco do terminal"
```

Isso adiciona `Signed-off-by: Seu Nome <seu@email>` ao commit, indicando que você
tem o direito de contribuir com aquele código sob a licença do projeto.

## Padrões de código

- TypeScript estrito; evite `any` quando houver alternativa tipada.
- UI em português, CSS puro e ícones SVG inline.
- Não adicione dependências de runtime sem discutir o custo na issue. O app
  precisa continuar leve em RAM, CPU e tamanho de instalador.
- Preserve os contratos usados pelo CLI (`omaestri`), pelos testes e pelos
  identificadores/rótulos existentes na interface.
- Segurança primeiro: valide caminhos, URLs e origens; nunca logue segredos.

## Testes

A suíte usa Vitest e roda em Node, sem precisar abrir o Electron:

```powershell
npm run typecheck
npm test
```

Testes novos devem cobrir o caminho feliz e pelo menos um caso de erro. Se a
mudança tocar em IPC, CLI, persistência ou no updater, inclua um teste de
contrato que trave o formato usado pelas outras camadas.

## Reportando bugs e vulnerabilidades

- Bugs e propostas: abra uma issue com o template correspondente.
- Falhas de segurança: **não abra issue pública**. Siga o
  [SECURITY.md](SECURITY.md).

## Licença

Ao contribuir, você concorda que sua contribuição é licenciada sob a
GPL-3.0-or-later, a mesma licença do projeto. Veja [LICENSE](LICENSE).
