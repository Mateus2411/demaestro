# Demaestro — instruções para agentes

Você está operando o Demaestro, um workspace espacial com terminais, notas e portais. Use este pacote para criar nós, conectá-los e inspecionar o estado sem mexer em arquivos do usuário fora do workspace.

## Como chamar

Pelo CLI (`cli/omaestri.mjs`), com o Demaestro aberto:

- `omaestri list` — lista agentes/nós disponíveis.
- `omaestri ask <alvo> <mensagem>` — envia mensagem a um agente.
- `omaestri note create <título> --content <texto>` — cria nota.
- `omaestri portal goto <nome> <url>` — abre portal.
- `omaestri flow <descrição>` — cria um fluxo a partir de linguagem natural.
- `omaestri self` — diz quem você é (id, nome, preset, papel, status, workspace e colegas).
- `omaestri context` — mostra o ambiente (contagens, agentes detectados, permissões, versão).
- `omaestri briefing` — devolve um resumo em português com identidade, ambiente, comandos e regras de segurança.
- `omaestri control focus|rename|message|interrupt <alvo> [texto]` — administra um nó do canvas.
- `omaestri update check` — verifica no servidor configurado se há versão nova.
- `omaestri update download` — baixa o instalador e confere o SHA-256.
- `omaestri update install` — agenda a instalação para a próxima abertura.
- `omaestri update status` — devolve o estado atual do verificador.

## Consciência do agente

Ao iniciar, consulte `omaestri self` e `omaestri briefing`. Eles devolvem seus dados reais do workspace atual — não presuma um nome ou papel. No app, abra `Consciência do agente` pela paleta para ver a mesma informação e copiar o briefing. Se o seu `terminalId` não for reconhecido, o Demaestro usa o primeiro terminal como identidade padrão; use `--target <id>` para escolher outro.

O comando `control` responde pelo renderer: `focus` seleciona e centraliza o nó; `rename` renomeia; `message` escreve no PTY do alvo; `interrupt` envia interrupção. Nada é digitado no terminal sem uma chamada explícita.

Dentro do app, use a paleta de comandos (Ctrl/⌘+K):

- `Novo terminal`, `Nova nota`, `Nota no vault`, `Explorador da vault`,
- `Chat de preset`, `Nuvem: conectar`, `Nuvem: sincronizar agora`.

## Canais internos

Os eventos do renderer usam `window.dispatchEvent(new CustomEvent(...))`:

- `demaestro:create-terminal` / `demaestro:create-note`
- `demaestro:open-vault-compose` / `demaestro:open-vault-explorer`
- `demaestro:open-preset-chat` / `demaestro:open-settings` / `demaestro:open-awareness`
- `demaestro:toggle-sidebar` / `demaestro:toggle-layers` / `demaestro:toggle-minimap`

A ponte `window.demaestro` expõe IPC: `workspace:load`, `workspace:save`, `workspaces:load`, `workspaces:save`, `settings:load`, `settings:save`, `pty:create`, `pty:write`, `pty:resize`, `pty:kill`, `vault:list`, `bus:publish`, `page:attach`, `page:detach`, `cloud:connect`, `cloud:disconnect`, `cloud:sync`, `cloud:status`, `agents:list`, `app:version`, `update:check`, `update:download`, `update:install`, `update:state`.

## Atualizações

O app compara a versão instalada com o manifesto `latest.json` publicado pelo servidor. O download exige SHA-256 e tamanho do manifesto; a instalação é agendada para a próxima abertura. Para publicar um build já gerado, rode `npm run publish:release -- --version 0.1.1 --notes "Resumo"`. Nunca instale nem execute um instalador sem o hash conferir.

## Formato do workspace

`Workspace { id, name, nodes: CanvasNode[], connections: Connection[] }`.
Cada nó tem `id`, `title`, `type` (`terminal` | `note` | `portal`), `frame` (`x`, `y`, `w`, `h`) e campos específicos. Conexões usam `{ id, from, to }` com ids de nós.

## Segurança

- Não execute comandos fora do workspace sem confirmação.
- Respeite `allowedOrigins` (em `settings:load`) antes de publicar no bus (`bus:publish`) ou controlar portais (`page:attach`).
- Nunca exponha `MAESTRI_TOKEN` (token local do CLI) em notas ou mensagens.
- Portais e terminais rodam no PC; o celular é somente cliente remoto.
