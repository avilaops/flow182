import pkg from 'pg';
const { Client } = pkg;
import { readFileSync } from 'fs';
const env = readFileSync('/opt/flow182/shared/.env', 'utf8');
const m = env.match(/^DATABASE_URL=(.+)$/m);
if (!m) { console.error('no DATABASE_URL'); process.exit(1); }
const sql = `
CREATE TABLE IF NOT EXISTS project_versions (
  id SERIAL PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  html TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'build',
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_project_versions_project ON project_versions(project_id, created_at DESC);
`;
const c = new Client({ connectionString: m[1].trim() });
await c.connect();
await c.query(sql);
const r = await c.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name='project_versions' ORDER BY ordinal_position");
console.log('OK columns:', r.rows);
const idx = await c.query("SELECT indexname FROM pg_indexes WHERE tablename='project_versions'");
console.log('OK indexes:', idx.rows);
await c.end();
