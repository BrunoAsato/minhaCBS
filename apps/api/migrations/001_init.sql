-- minhaCBS PostgreSQL schema (migrated from SQLite)

CREATE TABLE IF NOT EXISTS empresa (
  id UUID PRIMARY KEY,
  cnpj_base CHAR(8) NOT NULL,
  razao_social TEXT NOT NULL,
  cnpj_completo CHAR(14),
  cert_thumbprint TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS credencial_api (
  empresa_id UUID PRIMARY KEY REFERENCES empresa(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL,
  client_secret_enc TEXT NOT NULL,
  ambiente TEXT NOT NULL DEFAULT 'producao',
  ativo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS solicitacao (
  id UUID PRIMARY KEY,
  empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
  tipo_api TEXT NOT NULL,
  tiquete TEXT,
  status TEXT NOT NULL,
  t_ea_segundos INTEGER,
  codigo_erro TEXT,
  mensagem TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_solicitacao_empresa ON solicitacao (empresa_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS apuracao_snapshot (
  id UUID PRIMARY KEY,
  solicitacao_id UUID NOT NULL REFERENCES solicitacao(id) ON DELETE CASCADE,
  gerado_em TIMESTAMPTZ,
  json_blob JSONB NOT NULL,
  schema_version TEXT DEFAULT '1.0.0'
);

CREATE TABLE IF NOT EXISTS quota_diaria (
  data DATE NOT NULL,
  empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
  tipo_api TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (data, empresa_id, tipo_api)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY,
  actor TEXT,
  acao TEXT NOT NULL,
  metadata_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerta (
  id UUID PRIMARY KEY,
  empresa_id UUID REFERENCES empresa(id) ON DELETE CASCADE,
  nivel TEXT NOT NULL,
  titulo TEXT NOT NULL,
  mensagem TEXT NOT NULL,
  lido BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_user (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_empresa (
  user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, empresa_id)
);