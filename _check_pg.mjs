import pkg from 'pg';
const { Client } = pkg;

const c = new Client({
  host: '167.235.237.87',
  port: 5432,
  database: 'postgres',
  user: 'postgres',
  password: '7Aciqgr7@'
});

try {
  await c.connect();
  console.log('✅ Conectado ao PostgreSQL 167.235.237.87');
  
  const dbRes = await c.query("SELECT datname FROM pg_database WHERE datname='flow182'");
  console.log(dbRes.rows.length ? '✅ Database flow182 EXISTS' : '⚠️  Database flow182 NOT FOUND');
  
  const userRes = await c.query("SELECT usename FROM pg_user WHERE usename='flow182'");
  console.log(userRes.rows.length ? '✅ User flow182 EXISTS' : '⚠️  User flow182 NOT FOUND');
  
  await c.end();
} catch (e) {
  console.error('❌', e.message);
  process.exit(1);
}
