// scripts/apply-migrations-local.mjs
// Apply pending migrations to local DB (reads DATABASE_URL from .env)
import pkg from 'pg';
const { Client } = pkg;
import { readFileSync, existsSync } from 'fs';

// Manual .env parse (avoid dotenv dependency)
if (existsSync('.env')) {
  const env = readFileSync('.env', 'utf8');
  for (const line of env.split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const url = process.env.DATABASE_URL;
if (!url) { console.error('No DATABASE_URL in .env'); process.exit(1); }

const migrations = [
  'src/db/migrations/005_user_role.sql',
  'src/db/migrations/006_product_events.sql',
];

const c = new Client({ connectionString: url });
await c.connect();
console.log('Connected to', url.replace(/:[^:@]+@/, ':***@'));

// Check current state
const before = await c.query(`
  SELECT column_name FROM information_schema.columns 
  WHERE table_name='users' AND column_name='role'
`);
console.log('users.role exists before:', before.rows.length > 0);

for (const file of migrations) {
  if (!existsSync(file)) { console.log('SKIP (not found):', file); continue; }
  const sql = readFileSync(file, 'utf8');
  console.log(`\nApplying ${file}...`);
  try {
    await c.query(sql);
    console.log('  OK');
  } catch (e) {
    console.error('  FAILED:', e.message);
  }
}

// Verify
const after = await c.query(`
  SELECT table_name FROM information_schema.tables 
  WHERE table_schema='public' 
    AND table_name IN ('users','product_events','user_onboarding','referrals')
  ORDER BY table_name
`);
console.log('\nTables present:', after.rows.map(r => r.table_name).join(', '));

const roleCol = await c.query(`
  SELECT column_name FROM information_schema.columns 
  WHERE table_name='users' AND column_name='role'
`);
console.log('users.role exists after:', roleCol.rows.length > 0);

await c.end();
console.log('\nDone ✅');
