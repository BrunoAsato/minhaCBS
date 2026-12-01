# Segurança — minhaCBS

Dados tratados: **credenciais Receita Integra**, **certificados A1**, **apurações CBS** (dados fiscais).

## Camadas

| Camada | Medida |
|--------|--------|
| Transporte | HTTPS (nginx + `COOKIE_SECURE=true`) |
| Sessão | JWT em cookie `HttpOnly`, assinado (`@fastify/cookie`), `SameSite=strict` em HTTPS |
| Segredos RF | `client_secret` e `.pfx` cifrados (AES-256-GCM) com `ENCRYPTION_KEY` |
| Isolamento | Empresa ↔ utilizador (`user_empresa`); API verifica acesso em toda rota `/:id` |
| Admin | `PLATFORM_ADMIN_EMAILS` + flag no banco; rotas `/api/admin/*` |
| Abuso | Rate limit global + limites mais rígidos em login/registo |
| Cabeçalhos | Helmet (CSP básica, `noSniff`, `frameguard`, HSTS atrás de proxy) |

## Variáveis obrigatórias em produção

- `SESSION_SECRET` — ≥ 32 caracteres, aleatório
- `ENCRYPTION_KEY` — 64 hex (32 bytes)
- `COOKIE_SECURE=true`
- `CORS_ORIGINS` — normalmente `https://minhacbs.com.br` (vírgula para mais origens)
- `PLATFORM_ADMIN_EMAILS` — e-mails que podem ser admin da plataforma

Opcional:

- `REGISTRATION_OPEN` — em produção o padrão é **`false`** (clientes criados em `/admin`)
- Auditoria de `login_ok`, `login_fail`, `register_*` em `audit_log` (ator `auth`)
- Senha de conta: ≥12 caracteres, letras **e** números; scrypt N=16384
- Rate limit extra: consultas CBS (20/h), geração RF automática (3/h)
- CSP ativa em produção (scripts só do próprio domínio)
- `TRUST_PROXY=true` (padrão atrás do nginx)
- `RF_AUTO_CREDENTIALS=false` — desativa Playwright/credencial automática no servidor

## Boas práticas operacionais

1. Rotacione `SESSION_SECRET` e `ENCRYPTION_KEY` apenas com plano de migração (re-cifrar secrets no banco).
2. Não commite `.env` nem backups de Postgres sem cifragem.
3. Restringir SSH na VPS e firewall à porta da aplicação interna (`127.0.0.1:3250`).
4. Monitorar `audit_log` e falhas de login (rate limit).

## Limitações conhecidas

- Upload de `.pfx` no modo automático concentra risco no servidor — use só se aceitar esse modelo.
- Automação do portal RF pode falhar; não substitui controles manuais da Receita.
- Cadastro aberto (`REGISTRATION_OPEN`) pode ser fechado quando houver fluxo só por convite.