-- 004: Generation versioning for projects.
-- Stores an immutable copy of generated HTML for every save (build/rebuild/onboarding/revert).
CREATE TABLE IF NOT EXISTS project_versions (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  html TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'build', -- 'build' | 'rebuild' | 'onboarding' | 'revert'
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_project_versions_project ON project_versions(project_id, created_at DESC);
