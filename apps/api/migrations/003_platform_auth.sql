ALTER TABLE app_user
  ADD COLUMN IF NOT EXISTS is_platform_admin BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_user_empresa_empresa ON user_empresa (empresa_id);