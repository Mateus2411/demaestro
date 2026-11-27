# Demaestro Cloud Server

Servidor HTTP Node puro para contas, sync de workspace e relay de presença/terminal.

## Variáveis de ambiente

- `DEMAESTRO_PORT` (padrão 8787)
- `DEMAESTRO_DATA_DIR` (padrão ./data)
- `DEMAESTRO_ORIGIN` (origem permitida para CORS)

## Rodar localmente

```sh
node server/index.mjs
```

Ou a partir da pasta `server/`:

```sh
node index.mjs
```

Health check: `GET /api/health`.

## Atrás de proxy reverso (Caddy/Nginx) com TLS

Configure o proxy para encaminhar para `http://127.0.0.1:8787` e defina `DEMAESTRO_ORIGIN` para a origem do cliente (ex.: `https://app.exemplo.com`). TLS termina no proxy.

## Configurar no desktop

Defina a URL da nuvem (ex.: `https://nuvem.exemplo.com`) e faça login com e-mail/senha no painel de conta.