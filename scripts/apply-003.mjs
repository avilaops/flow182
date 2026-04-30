import pkg from 'pg';
const { Client } = pkg;
import { readFileSync } from 'fs';
const env = readFileSync('/opt/root/avilaops/flow182/shared/.env', 'utf8');
const m = env.match(/^DATABASE_URL=(.+)$/m);
if (!m) { console.error('no DATABASE_URL'); process.exit(1); }
const sql = `
ALTER TABLE projects ADD COLUMN IF NOT EXISTS template_id TEXT;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS blocks_json JSONB;
ALTER TABLE projects ADD COLUMN IF NOT EXISTS schema_json JSONB;
`;
const c = new Client({ connectionString: m[1].trim() });
await c.connect();
await c.query(sql);
const r = await c.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name='projects' AND column_name IN ('template_id','blocks_json','schema_json') ORDER BY column_name");
console.log('OK columns:', r.rows);
await c.end();