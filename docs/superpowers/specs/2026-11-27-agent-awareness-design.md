# Consciência do Agente — desenho

## Intenção
Hoje o agente (terminal com preset de IA) responde mensagens pelo bus, mas não sabe quem é, onde está nem o que pode fazer. O usuário quer que ele esteja "consciente" e totalmente manipulável: ver a própria identidade, entender o ambiente, administrar e ser administrado.

## Objetivos
- Identidade consultável: nome, id, preset, papel, status, workspace e posição no canvas.
- Contexto do ambiente: contagem de nós/notes/portais/conexões, agentes instalados no PC, permissões (bus, portais, origens, nuvem), versão e plataforma.
- Briefing em português, pronto para ser injetado no agente, com identidade + comandos disponíveis.
- Controle: focar nó, renomear, enviar mensagem e interromper — pela UI e pelo CLI.
- O próprio pacote `skills/demaestro` ensina a IA a chamar `omaestri self` / `briefing` ao iniciar.

## Não-objetivos
- Consciência artificial/persistente fora do workspace (sem modelo próprio, sem memória nova, sem autogestão de processos do sistema).
- Digitar automaticamente no terminal do usuário — nada é injetado sem ação explícita.
- Novas dependências.

## Abordagens
1. **Somente documentação** (atualizar o SKILL.md): barato, mas o agente continuaria sem saber seus dados reais. Descartada.
2. **Injeção automática no PTY ao criar terminal**: daria consciência imediata, mas polui o shell e pode disparar comandos no terminal do usuário. Descartada por segurança.
3. **Escolhida**: construtores puros em `shared` + comandos CLI (`self`, `context`, `briefing`, `control`) + diálogo "Consciência do agente" na UI. O agente consulta quando precisa; o usuário vê e controla na interface. Nada é escrito no PTY sem comando explícito.

## Decisões de implementação
- Tipos e builders em `src/shared/agentAwareness.ts`, reaproveitados por renderer e main.
- `CliBridge` resolve `self`/`briefing` pelo `terminalId` da requisição (quem chamou) ou por `--target`.
- `control` usa os handlers existentes do renderer (`node:rename`) e um novo handler `control:focus`; mensagem e interrupt usam o `PtyManager` existente.
- Diálogo com IDs prefixados `awareness-`, seguindo o padrão visual hairline/menta dos demais diálogos.
- `api.appVersion()` adicionado para mostrar a versão real sem expor Node no renderer.
