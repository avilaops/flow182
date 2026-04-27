import pkg from 'pg';
import { readFileSync } from 'fs';

const env = readFileSync('.env', 'utf8');
const url = env.match(/^DATABASE_URL=(.+)$/m)[1].trim().replace(/^['"]|['"]$/g, '');

const c = new pkg.Client({ connectionString: url });
await c.connect();
console.log('Connected:', url.replace(/:[^:@]+@/, ':***@'));

const sql = readFileSync('src/db/migrations/007_oauth_users.sql', 'utf8');
await c.query(sql);
console.log('Migration 007 applied OK');

const r = await c.query(`
  SELECT column_name, is_nullable FROM information_schema.columns
  WHERE table_name='users' AND column_name IN ('password_hash','github_id','github_login')
  ORDER BY column_name
`);
console.log(r.rows);

await c.end();
