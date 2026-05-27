-- 003: Builder metadata on projects
-- Persiste template selecionado pelo classifier, lista de blocos usados
-- e schema de dados detectado, para permitir edição posterior e rastreio.

ALTER TABLE projects ADD COLUMN IF NOT EXISTS template_id TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS blocks_json JSONB;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS schema_json JSONB;
