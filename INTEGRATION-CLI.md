# Demaestro — vocabulário de ações CLI → renderer

Contrato complementar a INTEGRATION.md. CLI (Issue 7), notas (Issue 8) e portais (Issue 9) usam exatamente estes nomes e formatos.

## Resolução de alvo (comum)

target pode ser: id exato, depois título exato, depois título case-insensitive, depois prefixo único do id/título. Zero ou mais de um candidato: lançar Error listando candidatos.

## Notas — action note

payload enviado ao renderer: { action, payload, terminalId }

- list | payload {} | retorno Array<{id,title,stack,preview}>
- create | payload {title:string, stack?:string, content?:string} | retorno {id,title,stack,content}
- show | payload {target:string} | retorno {id,title,stack,content}
- update | payload {target:string, title?:string, stack?:string, content?:string, append?:string} | retorno {id,title,stack,content}
- delete | payload {target:string} | retorno {ok:true}

append acrescenta ao conteúdo com uma quebra de linha. stack padrão: Misc. Título padrão em create: Untitled.

## Portais — action portal

- list | payload {} | retorno Array<{id,title,url}>
- create | payload {url:string, title?:string} | retorno {id,title,url}
- goto | payload {target:string, url:string} | retorno {id,title,url}
- reload | payload {target:string} | retorno {ok:true}
- close | payload {target:string} | retorno {ok:true}
- focus | payload {target:string} | retorno {ok:true}

URL sem scheme: completar com https://. close remove o nó. focus seleciona o nó e centraliza o viewport nele.

## Comandos do CLI (Issue 7)

- omaestri list [--json] → {agents,notes,portals}
- omaestri ask <alvo> <texto...> [--wait ms] → texto da resposta
- omaestri check <alvo> [--lines n] → últimas n linhas (padrão 200)
- omaestri note list|show|create|update|delete ...
- omaestri portal list|create|goto|reload|close|focus ...
- omaestri say <alvo> <texto...> → escreve no terminal sem esperar resposta
- omaestri recall <consulta> → busca no conteúdo das notas, devolve trechos

Conexão: env MAESTRI_PORT, MAESTRI_TOKEN, MAESTRI_TERMINAL_ID (injetados pelo main no PTY).
Fallback: arquivo USERPROFILE/.demaestro/cli.json com {port,token,terminalId}.
Sem conexão: erro claro com instrução de abrir um terminal no Demaestro.
