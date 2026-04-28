import pg from 'pg';
const c = new pg.Client({ connectionString: 'postgresql://flow182:flow182_dev@127.0.0.1:5432/flow182' });
await c.connect();
const cols = await c.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name='projects' ORDER BY ordinal_position`);
console.log('projects columns:');
for (const r of cols.rows) console.log(' -', r.column_name, r.data_type);

const tables = await c.query(`SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename`);
console.log('\ntables:', tables.rows.map(r=>r.tablename).join(', '));
await c.end();
