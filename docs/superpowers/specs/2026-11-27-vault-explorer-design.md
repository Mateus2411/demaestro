# Design — explorador leve da vault

## Intenção
O usuário quer ver as pastas da vault "e tals" e poder editar algo ali. Hoje o diálogo de nota mostra só pastas inferidas de arquivos `.md`, não mostra pastas vazias e obriga a criar/abrir um nó do canvas para editar. Queremos um explorador rápido, discreto e integrado ao visual atual.

## Abordagens
1. **Diálogo de explorador com listagem de pastas via IPC (escolhido)**: uma árvore com pastas reais (inclusive vazias), busca por notas, editor Markdown no local, salvamento no arquivo e botão para abrir no Obsidian. Reaproveita `buildVaultTree`, o estilo dos diálogos e o dock de ações rápidas.
2. **Só mejorar a árvore do compositor**: barato, mas continua sem pastas vazias e sem edição direta confortável.
3. **Gerenciador de arquivos completo**: criar/renomear/excluir pastas e arquivos; excessivo, lento de usar e fora do pedido.

## Decisões
- Novo IPC `vault:folders` → `api.vaultFolders(): Promise<string[]>`; `ObsidianVault.folders()` lista diretórios relativos, ignora `.obsidian` e usa apenas caminhos seguros.
- `buildVaultTree(paths, folders?)` aceita caminhos de pastas e cria nós mesmo sem notas; `isSafeVaultFolderPath()` valida diretórios relativos.
- A árvore usada no compositor é extraída para `VaultTree.tsx` e reaproveitada pelo explorador.
- `VaultExplorerDialog` carrega `status`, notas e pastas em paralelo; busca filtra notas por título/caminho; clicar numa nota carrega o conteúdo com `vaultRead` e salva com `vaultWrite`.
- O editor mostra o caminho, estado "Alterações não salvas", prévia Markdown e ações **Salvar alterações** e **Abrir no Obsidian**.
- Abertura pelo dock de ações rápidas (`demaestro:open-vault-explorer`) e pela paleta de comandos; nenhum botão novo na toolbar principal.
- Sem novas dependências, sem mudança em `Connection`, workspaces, persistência ou contrato de notas do canvas.

## Fora de escopo
Criar, renomear ou excluir pastas/arquivos; editar arquivos não-Markdown; resolver conflitos de edição externa; chat com IA no explorador (o compositor já faz isso).

## Critério de aceite
- Árvore mostra pastas vazias e notas ordenadas; busca reduz notas sem quebrar a árvore.
- Nota selecionada pode ser editada e salva no vault; `Abrir no Obsidian` usa o caminho seguro.
- `npm run typecheck`, `npm test`, `npm run build:dir` e `npm run build` limpos.
