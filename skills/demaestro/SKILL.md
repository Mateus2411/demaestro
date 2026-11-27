# Demaestro — instruções para agentes

Você está operando o Demaestro, um workspace espacial com terminais, notas e portais. Use este pacote para criar nós, conectá-los e inspecionar o estado sem mexer em arquivos do usuário fora do workspace.

## Como chamar

Pelo CLI (`cli/omaestri.mjs`), com o Demaestro aberto:

- `omaestri list` — lista agentes/nós disponíveis.
- `omaestri ask <alvo> <mensagem>` — envia mensagem a um agente.
- `omaestri note create <título> --content <texto>` — cria nota.
- `omaestri portal goto <nome> <url>` — abre portal.
- `omaestri flow <descrição>` — cria um fluxo a partir de linguagem natural.

Dentro do app, use a paleta de comandos (Ctrl/⌘+K):

- `Novo terminal`, `Nova nota`, `Nota no vault`, `Explorador da vault`,
- `Chat de preset`, `Nuvem: conectar`, `Nuvem: sincronizar agora`.

## Canais internos

Os eventos do renderer usam `window.dispatchEvent(new CustomEvent(...))`:

- `demaestro:create-terminal` / `demaestro:create-note`
- `demaestro:open-vault-compose` / `demaestro:open-vault-explorer`
- `demaestro:open-preset-chat` / `demaestro:open-settings`
- `demaestro:toggle-sidebar` / `demaestro:toggle-layers` / `demaestro:toggle-minimap`

A ponte `window.demaestro` expõe IPC: `workspace:load`, `workspace:save`, `workspaces:load`, `workspaces:save`, `settings:load`, `settings:save`, `pty:create`, `pty:write`, `pty:resize`, `pty:kill`, `vault:list`, `bus:publish`, `page:attach`, `page:detach`, `cloud:connect`, `cloud:disconnect`, `cloud:sync`, `cloud:status`.

## Formato do workspace

`Workspace { id, name, nodes: CanvasNode[], connections: Connection[] }`.
Cada nó tem `id`, `title`, `type` (`terminal` | `note` | `portal`), `frame` (`x`, `y`, `w`, `h`) e campos específicos. Conexões usam `{ id, from, to }` com ids de nós.

## Segurança

- Não execute comandos fora do workspace sem confirmação.
- Respeite `allowedOrigins` (em `settings:load`) antes de publicar no bus (`bus:publish`) ou controlar portais (`page:attach`).
- Nunca exponha `MAESTRI_TOKEN` (token local do CLI) em notas ou mensagens.
- Portais e terminais rodam no PC; o celular é somente cliente remoto.
