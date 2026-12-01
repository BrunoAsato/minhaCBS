# minhaCBS

**Apuração Assistida de CBS** — produção em **https://minhacbs.com.br** com **PostgreSQL** na VPS.

## Arquitetura

- `apps/web` — SPA React (UI)
- `apps/api` — Fastify + PostgreSQL + orquestração RF (OAuth, jobs assíncronos)
- `apps/desktop` — cliente Tauri opcional (certificado local + pode apontar para a API)
- `deploy/` — Docker Compose (Postgres + API + Caddy TLS)

## Desenvolvimento local

```bash
docker run -d --name minhacbs-pg -e POSTGRES_USER=minhacbs -e POSTGRES_PASSWORD=minhacbs -e POSTGRES_DB=minhacbs -p 5432:5432 postgres:16-alpine
pnpm install
export DATABASE_URL=postgresql://minhacbs:minhacbs@127.0.0.1:5432/minhacbs
pnpm migrate
pnpm dev
```

Web: http://localhost:5173 · API: http://localhost:3000

## Deploy VPS

Ver [deploy/VPS.md](deploy/VPS.md).

## Testes

```bash
pnpm --filter @minhacbs/cbs-client test
```