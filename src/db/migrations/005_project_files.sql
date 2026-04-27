-- 005_project_files.sql
-- File-tree storage para apps gerados pelo builder. 1 row por arquivo.
-- Suporta as ações MCP file.create / file.update / file.delete / project.read.

CREATE TABLE IF NOT EXISTS project_files (
  id          BIGSERIAL PRIMARY KEY,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  path        TEXT NOT NULL,
  content     TEXT NOT NULL DEFAULT '',
  language    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(project_id, path)
);

CREATE INDEX IF NOT EXISTS idx_project_files_project
  ON project_files(project_id);
