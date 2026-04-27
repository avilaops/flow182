import { readFileSync } from 'fs';
import pkg from 'pg';
const url = readFileSync('.env', 'utf8').match(/^DATABASE_URL=(.+)$/m)[1].trim();
const c = new pkg.Client({ connectionString: url });
await c.connect();
const r = await c.query(`
  SELECT column_name FROM information_schema.columns
  WHERE table_name='users'
    AND (column_name LIKE 'stripe_%' OR column_name LIKE 'plan_%' OR column_name='trial_ends_at')
  ORDER BY column_name
`);
console.log('users billing cols:', r.rows.map((x) => x.column_name).join(', '));
const r2 = await c.query(`SELECT to_regclass('billing_events') AS t`);
console.log('billing_events table:', r2.rows[0].t);
await c.end();
