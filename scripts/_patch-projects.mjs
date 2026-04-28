import pg from 'pg';
const c = new pg.Client({ connectionString: 'postgresql://flow182:flow182_dev@127.0.0.1:5432/flow182' });
await c.connect();
await c.query(`
  ALTER TABLE projects ADD COLUMN IF NOT EXISTS template_id TEXT;
  ALTER TABLE projects ADD COLUMN IF NOT EXISTS blocks_json JSONB;
  ALTER TABLE projects ADD COLUMN IF NOT EXISTS schema_json JSONB;
`);
console.log('OK: template_id/blocks_json/schema_json adicionados em projects');
await c.end();
