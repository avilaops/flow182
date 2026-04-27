// scripts/diag-db.mjs - Diagnose local DB state
import pkg from 'pg';
const { Client } = pkg;
import { readFileSync } from 'fs';
const env = readFileSync('.env', 'utf8');
const m = env.match(/^DATABASE_URL=(.+)$/m);
const c = new Client({ connectionString: m[1].trim() });
await c.connect();

const u = await c.query('SELECT current_user, session_user');
console.log('Connected as:', u.rows[0]);

const owners = await c.query(`SELECT tablename, tableowner FROM pg_tables WHERE schemaname='public' ORDER BY tablename`);
console.log('\nOwners:');
owners.rows.forEach(r => console.log(`  ${r.tablename}: ${r.tableowner}`));

const roles = await c.query(`SELECT rolname, rolsuper, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname=current_user`);
console.log('\nMy role:', roles.rows[0]);

await c.end();
