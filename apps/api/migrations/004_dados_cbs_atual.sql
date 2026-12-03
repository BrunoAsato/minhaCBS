-- Último retorno consolidado da RF por empresa e tipo de API (créditos, débitos, etc.)

CREATE TABLE IF NOT EXISTS dados_cbs_atual (
  empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
  tipo_api TEXT NOT NULL,
  solicitacao_id UUID REFERENCES solicitacao(id) ON DELETE SET NULL,
  tiquete TEXT,
  gerado_em TIMESTAMPTZ,
  json_blob JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (empresa_id, tipo_api)
);

CREATE INDEX IF NOT EXISTS idx_dados_cbs_atual_updated
  ON dados_cbs_atual (empresa_id, updated_at DESC);

-- Preencher a partir do último snapshot concluído (empresas já consultadas)
INSERT INTO dados_cbs_atual (empresa_id, tipo_api, solicitacao_id, tiquete, gerado_em, json_blob, updated_at)
SELECT DISTINCT ON (s.empresa_id, s.tipo_api)
  s.empresa_id,
  s.tipo_api,
  s.id,
  s.tiquete,
  a.gerado_em,
  a.json_blob,
  GREATEST(s.updated_at, COALESCE(a.gerado_em, s.updated_at))
FROM apuracao_snapshot a
JOIN solicitacao s ON s.id = a.solicitacao_id
WHERE s.status = 'CONCLUIDA'
ORDER BY s.empresa_id, s.tipo_api, a.gerado_em DESC NULLS LAST, s.updated_at DESC
ON CONFLICT (empresa_id, tipo_api) DO NOTHING;