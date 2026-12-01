# Deploy VPS — minhacbs.com.br

VPS Hostinger detectada: `69.62.64.167` (srv1654404.hstgr.cloud).

## DNS

Aponte o domínio **minhacbs.com.br** e **www** para `69.62.64.167` (registro A). Evite o IP de *parking* da Hostinger (`2.57.91.91`).

No painel onde o domínio está registrado (Registro.br ou Hostinger), crie:

| Nome | Tipo | Valor |
|------|------|--------|
| `@` | A | `69.62.64.167` |
| `www` | A | `69.62.64.167` |

## Proxy no host (Caddy/Nginx da VPS)

O app escuta em **127.0.0.1:3250**. Inclua o snippet em [`host-proxy-minhacbs.caddy`](host-proxy-minhacbs.caddy) no Caddy da VPS (mesmo padrão dos projetos em `/opt/kairo`, etc.) e recarregue o Caddy.

Há **nginx** na VPS respondendo na porta 80; até o virtual host existir, o domínio pode retornar 404.

## Painel Docker Hostinger (sem build no VPS)

O manager da Hostinger baixa só o `docker-compose` quando a URL é um repositório GitHub. Por isso o deploy em produção usa **`docker-compose.prod.yml`** (imagem `ghcr.io/brunoasato/minhacbs:latest`, build via GitHub Actions).

1. Faça push na `main` e aguarde o workflow **Publish container image**.
2. No painel Docker da VPS, crie/atualize o projeto `minhacbs` com a URL:
   `https://raw.githubusercontent.com/BrunoAsato/minhaCBS/main/docker-compose.prod.yml`
3. Defina as variáveis `POSTGRES_PASSWORD`, `ENCRYPTION_KEY`, `SESSION_SECRET`, `COOKIE_SECURE=true` e `PLATFORM_ADMIN_EMAILS` (e-mail do desenvolvedor, separado por vírgula se houver mais de um).

## Deploy manual na VPS (com SSH)

```bash
cd /opt/minhacbs   # rsync via deploy/deploy-vps.sh
cp deploy/.env.prod.local .env
docker compose -f docker-compose.prod.yml --env-file .env up -d
# ou build local: docker compose up -d --build
```

## Atualizar

Após novo build da imagem no GHCR: `docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d`

O PostgreSQL fica no volume `pgdata`. Backups: `pg_dump` no container postgres.