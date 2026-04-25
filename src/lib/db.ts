import 'server-only';
import { Pool } from 'pg';

declare global {
  // eslint-disable-next-line no-var
  var __flowPool: Pool | undefined;
}

export const pool: Pool =
  global.__flowPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
  });

if (process.env.NODE_ENV !== 'production') global.__flowPool = pool;

export async function query<T = any>(text: string, params: any[] = []) {
  const res = await pool.query(text, params);
  return res.rows as T[];
}

export async function queryOne<T = any>(text: string, params: any[] = []) {
  const rows = await query<T>(text, params);
  return rows[0] || null;
}
