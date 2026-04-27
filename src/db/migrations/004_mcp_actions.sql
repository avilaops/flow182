-- 004_mcp_actions.sql
-- MCP execution layer: tracking de toda ação disparada pelo /core/mcp/executor.
-- 1 row por execução (status pending → ok|error). Index por usuário/projeto
-- para a UI poder mostrar "audit trail" sem scan full.

CREATE TABLE IF NOT EXISTS actions (
  id           BIGSERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id   INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  type         TEXT NOT NULL,
  payload      JSONB NOT NULL DEFAULT '{}'::jsonb,
  result       JSONB,
  status       TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending','ok','error')),
  error        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_actions_user_created
  ON actions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_actions_project_created
  ON actions(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_actions_status
  ON actions(status);
