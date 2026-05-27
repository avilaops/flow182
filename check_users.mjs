import { pool, query } from './src/infra/db.ts';

async function checkUsers() {
  try {
    const users = await query('SELECT id, email, name, plan, credits, created_at FROM users ORDER BY created_at DESC LIMIT 5');
    console.log('Últimos 5 usuários cadastrados:');
    console.table(users);
    process.exit(0);
  } catch (error) {
    console.error('Erro:', error);
    process.exit(1);
  }
}

checkUsers();
