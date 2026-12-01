# Deploy VPS — minhacbs.com.br

VPS Hostinger detectada: `69.62.64.167` (srv1654404.hstgr.cloud).

## DNS

Aponte o domínio **minhacbs.com.br** e **www** para `69.62.64.167` (registro A).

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