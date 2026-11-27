# Design — menu de contexto dos workspaces

## Intenção
Em Configurações, o botão direito sobre um workspace deve abrir ações rápidas — inclusive criar outro workspace — sem exigir que a pessoa use os botões do formulário.

## Abordagens
1. **Menu de contexto próprio dentro de SettingsDialog (escolhido)**: estado local com `{ x, y, id }`, `onContextMenu` na lista e nos itens, `div` flutuante com ações que reusam as funções já existentes. Mantém CSS puro, sem dependências, e não mexe na API nem no registro.
2. Reusar o menu nativo do Electron: exigiria IPC novo e API de menu nativa; fora de propósito e inconsistente com o diálogo web.
3. Transformar os botões existentes em menu: esconderia ações óbvias do clique esquerdo e pioraria a descoberta.

## Decisões
- Clique esquerdo continua ativando o workspace; clique direito abre o menu ancorado no cursor.
- Sobre um item: **Abrir workspace**, **Criar novo workspace**, **Renomear…**, **Duplicar**, **Excluir** (desabilitado se só resta um) e **Abrir ao iniciar** (marcar/desmarcar).
- Sobre a área vazia da lista: **Criar novo workspace**.
- Fechar com `Esc`, clique fora ou após executar uma ação; o menu não bloqueia o restante do diálogo.
- Título e ações em português; nenhuma dependência nova; os botões atuais permanecem.

## Fora de escopo
Persistência, API IPC, atalhos globais e mudanças no registro de workspaces.
