#!/usr/bin/env node
import pg from 'pg';
const { Client } = pg;
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const PG_SUPER = 'postgresql://postgres:admin123@167.235.237.87:5432/postgres';
const PG_FLOW182 = 'postgresql://flow182:admin123@167.235.237.87:5432/flow182';

async function setupDatabase() {
  console.log('🚀 Flow182 - Database Setup\n');

  // Conectar direto como flow182 (assumindo que já existe)
  console.log('1️⃣ Conectando ao database flow182...');
  const flow182Client = new Client({ connectionString: PG_FLOW182 });
  
  try {
    await flow182Client.connect();
    console.log('   ✅ Conectado!\n');
  } catch (err) {
    console.error('   ❌ Erro de conexão:', err.message);
    console.log('\n⚠️  Database flow182 não existe. Execute no servidor:');
    console.log('   sudo -u postgres psql <<SQL');
    console.log("   CREATE USER flow182 WITH PASSWORD 'admin123';");
    console.log('   CREATE DATABASE flow182 OWNER flow182;');
    console.log('   SQL\n');
    return;
  }

  // 2. Aplicar schema principal
  console.log('2️⃣ Aplicando schema principal...');

  try {
    const schema = readFileSync('src/db/schema.sql', 'utf8');
    await flow182Client.query(schema);
    console.log('   ✅ Schema principal aplicado\n');
  } catch (err) {
    console.error('   ❌ Erro:', err.message);
    await flow182Client.end();
    return;
  }

  // 3. Aplicar migrations
  console.log('3️⃣ Aplicando migrations...');
  const migrationsDir = 'src/db/migrations';
  const migrations = readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const migration of migrations) {
    try {
      const sql = readFileSync(join(migrationsDir, migration), 'utf8');
      await flow182Client.query(sql);
      console.log(`   ✅ ${migration}`);
    } catch (err) {
      console.error(`   ❌ ${migration}: ${err.message}`);
    }
  }

  console.log('');

  // 4. Verificar estrutura
  console.log('4️⃣ Verificando estrutura final...');
  const { rows: tables } = await flow182Client.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name
  `);

  console.log(`   📊 ${tables.length} tabelas criadas:`);
  tables.forEach(({ table_name }) => console.log(`      - ${table_name}`));

  await flow182Client.end();
  console.log('\n✅ Setup completo!\n');
  console.log('📝 DATABASE_URL para .env:');
  console.log('   postgresql://flow182:admin123@167.235.237.87:5432/flow182\n');
}

setupDatabase().catch(console.error);
