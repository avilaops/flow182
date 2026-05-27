const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:changeit@localhost:5432/flow182'
});

async function checkUsers() {
  try {
    const res = await pool.query('SELECT id, email, name, plan, credits, created_at FROM users ORDER BY created_at DESC LIMIT 5');
    console.log('Últimos 5 usuários cadastrados:');
    console.table(res.rows);
    await pool.end();
  } catch (error) {
    console.error('Erro:', error.message);
    process.exit(1);
  }
}

checkUsers();
