-- 011_projects_archived.sql
-- Soft archive for projects. NULL = active, timestamp = archived.
-- Keeps history (HTML, deployments, files) intact; just hides from
-- the default dashboard listing.

ALTER TABLE projects ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_projects_user_archived
  ON projects(user_id, archived_at);
