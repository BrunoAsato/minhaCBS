CREATE TABLE IF NOT EXISTS cliente_feedback (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
  empresa_id UUID REFERENCES empresa(id) ON DELETE SET NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('sugestao', 'elogio', 'reclamacao')),
  mensagem TEXT NOT NULL,
  contato_resposta TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cliente_feedback_created ON cliente_feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cliente_feedback_user ON cliente_feedback (user_id, created_at DESC);