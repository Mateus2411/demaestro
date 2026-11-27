# Especificação — fluxo Obsidian polido + preview + chat de preset

## Objetivo

Complementar o suporte Obsidian existente com (1) avisos bem visíveis quando nenhum vault foi escolhido ou a sincronização falhou, (2) uma área de escrita no canvas que cria a nota diretamente no vault com as pastas já carregadas e permite pedir revisão de um agente, (3) preview Markdown hierárquico e (4) um chat para montar um preset rapidamente com apoio de IA.

## Decisões

- Não há novas dependências; ícones SVG inline; textos da UI em português.
- A toolbar principal continua com exatamente 8 botões. Novas ações vivem em um dock flutuante separado, em `QuickActions`.
- O vault continua sendo um diretório `.md`; nenhum plugin, MCP, webview embutido ou nuvem.
- O agente é acionado por um novo atalho `api.ask(target, prompt, wait?)`, que usa o mesmo PTY e `waitForIdle` já usados por `omaestri ask`, sem publicar no bus.
- O composer pré-carrega as pastas a partir de `api.vaultList()`; o agente recebe a árvore de pastas no prompt, então não precisa "descobrir" a estrutura.
- O fluxo de escrita é: rascunho → botão **Pedir revisão à IA** (pergunta se pode adicionar e se está bom) → resposta exibida → **Criar nota no vault** (ou **Usar resposta** antes de criar).
- O chat de preset conversa com um terminal escolhido, sugere uma especificação de preset e pode salvar a resposta como nota do vault ou aplicar um dos presets existentes como padrão.
- O vault é criado somente quando o usuário escolhe uma pasta; o app nunca cria a pasta automaticamente.

## Requisitos

### Avisos

- Configurações mostra chamado de erro com `role="alert"` quando `obsidianVaultPath` está vazio ou o vault não está conectado; inclui ação **Escolher vault…**.
- Quando a pasta existe mas não tem `.obsidian/`, mostrar aviso informativo de que é uma pasta Markdown comum.
- Nota vinculada a `vaultPath` mostra faixa de erro dentro do nó quando leitura/gravação falha, com botão que abre Configurações.
- CLI `obsidian read|write|create|open|list|search|import` sem vault diz explicitamente "Nenhum vault selecionado" e como conectar.

### Nota rápida no vault

- `QuickActions` expõe **Nota no vault** e **Chat de preset** sem alterar os 8 botões da toolbar.
- `VaultComposeDialog` carrega `vaultStatus()` e `vaultList()` ao abrir; deriva as pastas únicas dos caminhos `.md` e oferece `(raiz do vault)`.
- Campos: pasta, título, conteúdo Markdown, agente e botões **Pedir revisão à IA**, **Usar resposta**, **Criar nota no vault**.
- O caminho final é `pasta/vaultNotePath(titulo)` e passa por `isSafeVaultPath` antes de `api.vaultWrite`.
- A nota criada no canvas recebe `vaultPath`, `stack: 'Obsidian'`, abre em preview e fica selecionada.
- Sem vault conectado, o diálogo desabilita criar/revisar e mostra o mesmo aviso de Configurações.

### Preview Markdown

- `MarkdownPreview` renderiza títulos `#` a `####`, listas ordenadas e não ordenadas, tarefas `- [ ]`/`- [x]`, citações `>`, blocos de código cercados por ``` e linhas horizontais `---`.
- Negrito, itálico, código inline e strikethrough funcionam dentro de parágrafos e itens de lista.
- Links externos não são renderizados como HTML arbitrário; conteúdo continua sendo texto do React.

### Chat de preset

- `PresetChatDialog` permite escolher um terminal, enviar mensagens e ver a resposta do agente.
- Sugestões rápidas para "estudo", "código" e "revisão de nota" preenchem o prompt com um formato de preset: Objetivo / Comando / Prompt inicial / Critérios.
- A resposta pode ser salva como nota no vault e um dos presets existentes pode ser aplicado como padrão.

## Fora de escopo

- Detecção automática de conflitos entre edição local e arquivo alterado fora do app.
- Edição de frontmatter YAML, `fs.watch`, sincronização em tempo real com o app Obsidian.
- Presets customizados com comandos arbitrários; a lista de presets continua fixa.

## Critérios de aceite

- `npm run typecheck`, `npm test`, `npm run build:dir` e `npm run build` passam sem `IMPORT_IS_UNDEFINED`.
- Testes novo cobrem avisos, `askFromApp`, preview e diálogos.
- `git status --short` limpo; commits apenas locais; nada é pushed.
