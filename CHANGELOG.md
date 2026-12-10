# Changelog

Todas as mudanças relevantes deste projeto são registradas aqui. O formato segue
[Keep a Changelog](https://keepachangelog.com/pt-br/1.1.0/) e o projeto adere ao
[Versionamento Semântico](https://semver.org/lang/pt-br/).

## [Não publicado]

### Adicionado

### Corrigido

## [0.3.0] - 2026-12-10

### Adicionado

- Sistema de temas com presets Claro, Escuro, Nord, Solarized e Alto contraste,
  cor de destaque configurável, tema personalizado e opção de seguir o sistema.
- Boot sem flash: o tema salvo é aplicado antes do bundle do renderer.
- Escala tipográfica com piso de 11px e alvos mínimos de 24px nos controles
  pequenos.
- Servidor de nuvem, PWA mobile e cliente de nuvem no desktop.
- Fluxos guiados por IA para notas, presets e vault.
- Consciência do agente e painel de administração.
- Mini sistema de atualização: manifesto JSON, verificação SHA-256, download,
  instalação adiada e `omaestri update`.
- Rotas públicas de release no servidor e script `publish:release`.

### Corrigido

- Contraste WCAG AA validado nos cinco presets e no tema claro/escuro padrão.
- Token da nuvem criptografado em repouso e mascarado no carregamento de
  configurações.
- Origens permitidas negam por padrão (antes aceitavam `*`).
- Validação de entrada em `page:attach`.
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
