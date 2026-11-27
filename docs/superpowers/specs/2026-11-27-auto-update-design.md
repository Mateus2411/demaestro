# Mini sistema de atualização — desenho

## Intenção
Hoje cada mudança exige gerar `Demaestro Setup 0.1.0.exe` na mão. O usuário quer detector de atualização: o app avisa quando existe versão nova, baixa uma vez e instala, sem refazer o instalador em cada máquina.

## Objetivos
- Servidor self-hostable publica um manifesto `latest.json` com versão, notas, URL, tamanho e SHA-256.
- App compara versão local com a publicada, avisa na UI e oferece instalação.
- Download com verificação de hash e tamanho; nada é executado sem confirmação.
- Instalação adiada para a próxima abertura (NSIS `/S`), com relançamento automático pelo próprio app.
- Um comando `npm run publish:release` gera manifesto + artefato a partir do build existente.
- CLI expõe `omaestri update check|install` para o agente.

## Não-objetivos
- Não adicionar dependências (`electron-updater`, Squirrel, etc.).
- Não publicar na nuvem sem credenciais/domínio; o servidor local é a fonte.
- Não instalar automaticamente sem clique/confirmação.
- Não substituir assinatura de código; Windows SmartScreen continua exigindo OV/EV.

## Abordagens
1. **`electron-updater` + provider genérico**: robusto, mas adiciona dependência e exige feed no formato da lib; descartado para manir o instalador enxuto.
2. **AutoUpdater nativo do Electron**: só funciona com Squirrel/macOS, não com NSIS; descartado.
3. **Escolhida**: `fetch` nativo + manifesto JSON own + SHA-256 com `node:crypto`. Pequeno, auditável, reaproveita o servidor que já existe e não muda o pipeline de build.

## Decisões
- Configuração em `settings`: `updateUrl` (padrão vazio → usa `cloudUrl`) e `autoCheckEnabled` (padrão `true`).
- URLs aceitas: `https://` ou `http://` somente para loopback; o artefato deve ficar na mesma origem do manifesto.
- Comparação de versão numérica (`0.1.10 > 0.1.9`), ignorando prefixo `v` e sufixo pré-release.
-Estado do updater: `idle | checking | available | downloading | ready | up-to-date | error`.
- `pending.json` em `userData/updates/` guarda o instalador já verificado; aplicado no startup seguinte.
- Servidor: `GET /api/releases/latest` (público) e `GET /api/releases/download/:nome` (público, com sanitização de nome).
- UI em português, na seção "Atualizações" das Configurações; sem mudar a toolbar principal.
- Release script: `scripts/publish-release.mjs` lê `dist/Demaestro Setup <versão>.exe`, calcula hash e grava em `server/releases/`.
