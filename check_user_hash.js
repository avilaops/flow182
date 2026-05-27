const { Pool } = require('pg');

const pool = new Pool({
  connectionString: 'postgresql://postgres:changeit@localhost:5432/flow182'
});

async function checkUser() {
  try {
    const res = await pool.query('SELECT id, email, name, password_hash FROM users WHERE id=3');
    console.log('Dados do usuário (id=3):');
    console.log('Email:', res.rows[0].email);
    console.log('Nome:', res.rows[0].name);
    console.log('Password Hash:', res.rows[0].password_hash);
    console.log('\nNOTA: A senha original não pode ser recuperada do hash.');
    await pool.end();
  } catch (error) {
    console.error('Erro:', error.message);
    process.exit(1);
  }
}

checkUser();
