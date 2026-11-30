# Changelog

Todas as mudanças relevantes deste projeto são registradas aqui. O formato segue
[Keep a Changelog](https://keepachangelog.com/pt-br/1.1.0/) e o projeto adere ao
[Versionamento Semântico](https://semver.org/lang/pt-br/).

## [Não publicado]

### Adicionado

- Servidor de nuvem, PWA mobile e cliente de nuvem no desktop.
- Fluxos guiados por IA para notas, presets e vault.
- Consciência do agente e painel de administração.
- Mini sistema de atualização: manifesto JSON, verificação SHA-256, download,
  instalação adiada e `omaestri update`.
- Rotas públicas de release no servidor e script `publish:release`.

### Corrigido

- Instalação silenciosa no Windows agora encerra o app antigo e relança após
  atualizar (`/S --updated --force-run`).
- `pending.json` com hash inválido é descartado para evitar boot-loop.

## [0.1.0] - 2026-11-30

### Adicionado

- Canvas espacial com terminais, notas e portais web conectados por cordas.
- CLI local `omaestri` para controlar terminais, notas e portais.
- Integração com vault Obsidian e editor de notas Markdown.
- Workspaces múltiplos com seleção de nós abertos ao iniciar.
- Camadas, minimapa, paleta de comandos e sidebar recolhível.
