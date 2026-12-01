# Migração SQLite (desktop) → PostgreSQL (VPS)

O cliente Tauri (`apps/desktop`) ainda usa SQLite local. Dados de produção ficam no PostgreSQL da VPS.

## Export manual do desktop (se existir)

No macOS, o arquivo está em `~/Library/Application Support/com.minhacbs.desktop/minhacbs.db`.

1. Exporte empresas e credenciais manualmente pelo app (client_id + regenere secret no portal se necessário).
2. No site **https://minhacbs.com.br**, repita o onboarding — o `client_secret` será criptografado no Postgres (`client_secret_enc`).

## Campos equivalentes

| SQLite | PostgreSQL |
|--------|------------|
| empresa | empresa (UUID) |
| credencial_api + keyring | credencial_api.client_secret_enc (AES-256-GCM) |
| apuracao_snapshot.json_blob | JSONB |
| quota_diaria | quota_diaria (DATE) |