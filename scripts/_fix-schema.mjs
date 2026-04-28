import pg from 'pg';
const c = new pg.Client({ connectionString: 'postgresql://flow182:flow182_dev@127.0.0.1:5432/flow182' });
await c.connect();

const sqls = [
  `ALTER TABLE projects ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ`,
  `ALTER TABLE projects ADD COLUMN IF NOT EXISTS thumbnail_url TEXT`,
];

for (const sql of sqls) {
  try { await c.query(sql); console.log('OK:', sql.slice(0, 60)); }
  catch (e) { console.error('FAIL:', sql.slice(0, 60), e.message); }
}

// Cobre conversations, ai_conversations, ai_messages se forem usados
const tablesQ = await c.query("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename");
console.log('Tables:', tablesQ.rows.map(r => r.tablename).join(', '));

await c.end();
