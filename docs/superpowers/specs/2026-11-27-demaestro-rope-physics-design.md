# Design — física das cordas do canvas

## Intenção
As conexões entre nós parecem estranhas. Elas já usam uma corda Verlet, mas com gravidade alta, afundamento inicial grande e recriação completa da corda a cada movimento de nó, o que causa salto visual.

## Abordagens
1. **Ajustar o solver Verlet e atualizar as pontas incrementalmente (escolhido)**: reduzir gravidade/amplitude do sag, aumentar amortecimento e trocar `createRope` por `setRopeEndpoints` quando só as pontas mudam. Mantém o efeito de corda sem nova dependência e sem mudar o modelo de dados.
2. **Curva Bézier estática**: estável, mas perde completamente a sensação de corda e não reage ao arraste.
3. **Biblioteca de física**: excessiva para linhas de conexão e introduziria dependência e custo de sincronização com o workspace.

## Decisões
- `createRope` começa com sag de 6% da distância (antes 12%) e `rest = dist / (n - 1)`.
- `stepRope` usa gravidade `260`, damping `0.985`, `8` subpassos e `4` iterações de constraint (antes `900`, `0.98`, `12`, `3`).
- Nova função `setRopeEndpoints(rope, from, to)` atualiza `from`, `to` e `rest` preservando os pontos internos e suas velocidades; arrastar um nó não reinicia a corda.
- As pontas continuam fixas nas bordas dos nós; nenhuma mudança em `Connection`, API IPC ou `workspace.json`.
- Estilo visual permanece discreto: traço cinza com leve tracejado e destaque no hover.

## Fora de escopo
Motor de física geral, persistência de parâmetros da corda, novos controles de UI.
