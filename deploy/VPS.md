# Deploy VPS — minhacbs.com.br

VPS Hostinger detectada: `69.62.64.167` (srv1654404.hstgr.cloud).

## DNS

Aponte o domínio **minhacbs.com.br** e **www** para `69.62.64.167` (registro A).

No painel onde o domínio está registrado (Registro.br ou Hostinger), crie:

| Nome | Tipo | Valor |
|------|------|--------|
| `@` | A | `69.62.64.167` |
| `www` | A | `69.62.64.167` |

## Proxy no host (Caddy/Nginx da VPS)

O app escuta em **127.0.0.1:3250**. Inclua o snippet em [`host-proxy-minhacbs.caddy`](host-proxy-minhacbs.caddy) no Caddy da VPS (mesmo padrão dos projetos em `/opt/kairo`, etc.) e recarregue o Caddy.

Há **nginx** na VPS respondendo na porta 80; até o virtual host existir, o domínio pode retornar 404.

## Primeiro deploy

```bash
cd deploy
cp .env.example .env
# edite .env com senhas fortes
# ENCRYPTION_KEY: openssl rand -hex 32

docker compose up -d --build
```

## Atualizar

```bash
git pull
docker compose up -d --build
```

O PostgreSQL fica no volume `pgdata`. Backups: `pg_dump` no container postgres.