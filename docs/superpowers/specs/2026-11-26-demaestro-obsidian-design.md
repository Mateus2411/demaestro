# Demaestro — suporte a Obsidian (design)

## Contexto

O usuário pediu: "agru quero que cria um suporte para o obsidian podendo conectar ela e usar como tal tlgd". Ele já pediu para não ser incomodado com perguntas, então o desenho é decidido aqui e executado sem rodada de perguntas.

O Obsidian é, na prática, um diretório de arquivos Markdown (o *vault*). A forma mais robusta e sem dependências de integrar é tratar esse diretório como fonte das notas, mantendo as notas do canvas do Demaestro ligadas a arquivos `.md`.

## Abordagens consideradas

1. **Integrar pelo MCP do Obsidian do harness.** Improvável de ajudar: o MCP existe apenas na sessão do agente, não no app distribuído. Descartada.
2. **Integração por arquivos do vault dentro do Demaestro.** Escolhida. O app conecta a uma pasta, lê/escreve Markdown, liga notas do canvas a arquivos e abre notas via `obsidian://`. Sem novas dependências.
3. **Embeddar o Obsidian num webview/portal.** Pesado, frágil e com risco de quebrar com atualizações do Obsidian. Descartada.
4. **Plugin oficial do Obsidian.** Exige publicar/instalar plugin e sincronização própria; fora do escopo deste app. Descartada.

## Comportamento desejado

- **Conexão**: em Configurações, botão "Escolher vault…" abre o seletor de pasta nativo. O caminho escolhido fica em `settings.obsidianVaultPath` e sobrevive ao reinício. CLI: `omaestri obsidian connect <caminho>` / `disconnect` / `status`.
- **Notas do vault**: listar, ler, criar, atualizar e buscar arquivos `.md`. A busca ignora `.obsidian/`, `.trash/` e diretórios ocultos.
- **Canvas**: uma nota do canvas pode ter `vaultPath` (caminho relativo dentro do vault). Edição no canvas grava no arquivo; "Sincronizar" relê o arquivo; "Abrir no Obsidian" usa `obsidian://open`.
- **CLI**: `omaestri obsidian status | connect | disconnect | list | read | create | write | search | open | import`. `create` e `import` também criam notas no canvas ligadas ao arquivo.
- **Interface**: nova seção "Obsidian" no diálogo de configurações, com caminho, estado, botão de escolher pasta e botão de abrir vault. Botões de nota vinculada aparecem na barra de contexto do nó; a toolbar principal continua com exatamente 8 botões.
- **Idioma**: textos em português, consistente com o restante do app.

## Regras de segurança

- Nenhum caminho absoluto,UNC, drive, `..`, NUL ou segmento `.obsidian/` vindo de CLI/renderer é aceito como `vaultPath`; apenas caminhos relativos terminados em `.md`.
- Todo acesso passa por resolução dentro do root configurado. Quando o arquivo existe, `realpath` também precisa ficar dentro do root (bloqueia symlink que sai do vault).
- O root só é aceito se existir e for diretório. Não é criado automaticamente.
- `connect` por CLI é uma ação explícita do usuário; todos os outros comandos usam o root já configurado.
- Nenhuma dependência nova; apenas `fs`, `path` e APIs já presentes.

## Não escopo

- Sincronização em tempo real com `fs.watch` (a sincronização é sob demanda via comando/botão).
- Resolução automática de conflitos entre edição no Demaestro e no Obsidian.
- Edição de frontmatter pela UI; o conteúdo do arquivo é Markdown puro.
- Instalação/autorização de plugins do Obsidian ou Obsidian Sync.
- Reconciliar notas do canvas que já existem e não têm `vaultPath`.

## Critérios de aceite

- `npm run typecheck`, `npm test`, `npm run build:dir` e `npm run build` passam; nenhum `IMPORT_IS_UNDEFINED` nos logs.
- Testes cobrem: normalização de caminho, travessia de diretório, leitura/escrita/lista/busca em vault temporário, parsing de CLI, handlers do renderer e presença dos controles na UI.
- `omaestri obsidian ...` funciona de qualquer terminal do app; notas ligadas ao vault sobrevivem ao reinício.
- `tests/toolbar-parity.test.ts` continua verde (8 botões na toolbar principal).
- Commits apenas locais, sem push.
