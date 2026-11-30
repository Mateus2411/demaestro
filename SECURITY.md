# Política de Segurança

## Versões suportadas

O Demaestro está em desenvolvimento inicial. Apenas a versão mais recente
publicada recebe correções de segurança.

| Versão | Suporte |
| --- | --- |
| 0.1.x | Sim |
| < 0.1 | Não |

## Reportando uma vulnerabilidade

**Não abra uma issue pública para falhas de segurança.**

Use o canal privado do GitHub:

1. Acesse <https://github.com/Mateus2411/demaestro/security/advisories/new>.
2. Descreva o problema, o impacto e os passos para reproduzir.
3. Se possível, inclua a versão afetada, o sistema operacional e uma prova de
   conceito mínima.

Alternativa: envie um e-mail para **mateushenriquedasilva2411@gmail.com** com o
assunto `[SECURITY] Demaestro`.

Você pode esperar:

- Confirmação de recebimento em até 72 horas.
- Uma avaliação inicial e um prazo estimado de correção.
- Crédito no aviso de segurança, se você desejar.

Pedimos que não divulgue publicamente o problema antes de combinarmos uma data
de divulgação coordenada.

## Escopo relevante

O Demaestro executa terminais locais, abre portais web em `webview` e expõe um
servidor HTTP local para o CLI. Áreas de atenção incluem:

- Validação de caminhos do vault Obsidian (path traversal, caminhos absolutos).
- Validação de URLs e origens permitidas dos portais.
- Controle de portais pelo terminal (ações pré-definidas, sem JavaScript
  arbitrário).
- Integridade do updater (SHA-256, tamanho, URL segura, `pending.json`).
- Exposição do servidor local e autenticação por token.
- Execução de comandos no CLI `omaestri`.

## Boas práticas para usuários

- Baixe instaladores apenas das releases oficiais do repositório.
- Mantenha `allowedOrigins` restrito quando não precisar de `*`.
- Não cole tokens ou chaves em notas, terminais ou portais compartilhados.
- Mantenha o app atualizado pela seção **Atualizações** das Configurações.
