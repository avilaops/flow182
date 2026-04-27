import 'server-only';
import { Pool } from 'pg';

/**
 * db.ts — Postgres access layer.
 *
 * CONNECTION POOLING (Phase 05 sanity check)
 * ------------------------------------------
 * Uses a SINGLE process-wide `pg.Pool` (cached on `globalThis` in dev to
 * survive Next.js HMR). Every `query` / `queryOne` call goes through the
 * pool — no `new Client()` per request anywhere in the codebase.
 *
 * Pool sizing (good defaults for Next.js single-instance + Postgres ≤ 100
 * max_connections):
 *   - max:                       10  (per Node process)
 *   - idleTimeoutMillis:         30s (release idle clients quickly)
 *   - connectionTimeoutMillis:   2s  (fail fast on connect storms)
 *
 * If Flow182 ever scales to N processes, divide max accordingly so total
 * stays under Postgres `max_connections`.
 */

declare global {
  // eslint-disable-next-line no-var
  var __flowPool: Pool | undefined;
}

export const pool: Pool =
  global.__flowPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 2_000,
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
