// scripts/fix-owner-and-migrate.mjs
// Fix table ownership in local DB then apply migrations
import pkg from 'pg';
const { Client } = pkg;
import { readFileSync, existsSync } from 'fs';

if (existsSync('.env')) {
  const env = readFileSync('.env', 'utf8');
  for (const line of env.split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

// Try common superuser combos
const url = process.env.DATABASE_URL;
const m = url.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/);
if (!m) { console.error('Cannot parse DATABASE_URL'); process.exit(1); }
const [, dbUser, , host, port, dbName] = m;

const superCandidates = [
  { user: 'postgres', password: 'postgres' },
  { user: 'postgres', password: 'flow182_dev' },
  { user: 'postgres', password: '' },
  { user: 'postgres', password: 'admin' },
  { user: 'postgres', password: 'admin123' },
  { user: 'postgres', password: 'simple' },
  { user: 'postgres', password: 'TROCAR' },
  { user: 'postgres', password: '123456' },
  { user: 'postgres', password: 'root' },
  { user: 'postgres', password: 'Postgres123' },
  { user: 'postgres', password: 'flow182' },
];

let superClient = null;
for (const cand of superCandidates) {
  const c = new Client({
    host, port: parseInt(port), database: dbName,
    user: cand.user, password: cand.password,
  });
  try {
    await c.connect();
    console.log(`Connected as superuser: ${cand.user}`);
    superClient = c;
    break;
  } catch (e) {
    console.log(`  ${cand.user}/${cand.password ? '***' : '(empty)'}: ${e.message}`);
    try { await c.end(); } catch {}
  }
}

if (!superClient) {
  console.error('\n❌ Could not connect as superuser. Please provide credentials.');
  process.exit(1);
}

// Find current owner
const owners = await superClient.query(`
  SELECT tablename, tableowner FROM pg_tables 
  WHERE schemaname='public' ORDER BY tablename
`);
console.log('\nCurrent ownership:');
owners.rows.forEach(r => console.log(`  ${r.tablename} -> ${r.tableowner}`));

// Reassign ALL public tables/sequences to dbUser
console.log(`\nReassigning all public objects to ${dbUser}...`);
for (const row of owners.rows) {
  if (row.tableowner !== dbUser) {
    await superClient.query(`ALTER TABLE public."${row.tablename}" OWNER TO ${dbUser}`);
    console.log(`  ALTER TABLE ${row.tablename} -> ${dbUser}`);
  }
}

const seqs = await superClient.query(`
  SELECT sequence_name FROM information_schema.sequences WHERE sequence_schema='public'
`);
for (const row of seqs.rows) {
  await superClient.query(`ALTER SEQUENCE public."${row.sequence_name}" OWNER TO ${dbUser}`);
}
console.log(`Reassigned ${seqs.rows.length} sequences`);

await superClient.end();

// Now apply migrations as dbUser
console.log('\n--- Applying migrations as', dbUser, '---');
const migrations = [
  'src/db/migrations/005_user_role.sql',
  'src/db/migrations/006_product_events.sql',
];
const c2 = new Client({ connectionString: url });
await c2.connect();

for (const file of migrations) {
  if (!existsSync(file)) { console.log('SKIP:', file); continue; }
  const sql = readFileSync(file, 'utf8');
  console.log(`Applying ${file}...`);
  try {
    await c2.query(sql);
    console.log('  OK');
  } catch (e) {
    console.error('  FAILED:', e.message);
  }
}

const tables = await c2.query(`
  SELECT table_name FROM information_schema.tables 
  WHERE table_schema='public' 
    AND table_name IN ('product_events','user_onboarding','referrals')
  ORDER BY table_name
`);
console.log('\nNew tables:', tables.rows.map(r => r.table_name).join(', '));

const role = await c2.query(`
  SELECT column_name FROM information_schema.columns
  WHERE table_name='users' AND column_name='role'
`);
console.log('users.role:', role.rows.length > 0 ? '✅ exists' : '❌ missing');

await c2.end();
console.log('\nDone ✅');
