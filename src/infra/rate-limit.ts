import { query } from '@/infra/db';
import type { NextRequest } from 'next/server';

/**
 * Extrai IP do cliente respeitando cabeçalhos de proxy.
 * Usar SEMPRE para keys de rate-limit baseadas em IP.
 */
export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown'
  );
}

export type RateLimitResult = {
  ok: boolean;
  limit: number;
  used: number;
  remaining: number;
  resetIn: number; // seconds until oldest hit expires
};

/**
 * Sliding-window rate limit backed by Postgres.
 * Cheap enough for ≤ a few hundred req/s; trivial to swap for Redis later.
 *
 * @param key   scope:identifier (e.g. "build:user:42", "auth:ip:1.2.3.4")
 * @param max   max hits in the window
 * @param windowSec  window length in seconds
 */
export async function rateLimit(
  key: string,
  max: number,
  windowSec: number
): Promise<RateLimitResult> {
  // Defesa em profundidade: rejeita janelas não-numéricas mesmo que o caller seja interno.
  const w = Math.floor(Number(windowSec));
  if (!Number.isFinite(w) || w <= 0 || w > 86400 * 30) {
    throw new Error('rateLimit: invalid windowSec');
  }

  // Cleanup + count atomically. Janela parametrizada via make_interval.
  const rows = await query<{ count: number; oldest: Date | null }>(
    `WITH del AS (
       DELETE FROM rate_limits WHERE key = $1 AND ts < NOW() - make_interval(secs => $2)
     )
     SELECT COUNT(*)::int AS count, MIN(ts) AS oldest
     FROM rate_limits WHERE key = $1`,
    [key, w]
  );
  const used = rows[0]?.count ?? 0;
  const oldest = rows[0]?.oldest ?? null;
  const resetIn = oldest
    ? Math.max(0, w - Math.floor((Date.now() - new Date(oldest).getTime()) / 1000))
    : 0;

  if (used >= max) {
    return { ok: false, limit: max, used, remaining: 0, resetIn };
  }

  await query('INSERT INTO rate_limits (key) VALUES ($1)', [key]);
  return {
    ok: true,
    limit: max,
    used: used + 1,
    remaining: Math.max(0, max - used - 1),
    resetIn: resetIn || windowSec,
  };
}

export function rateLimitHeaders(r: RateLimitResult): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(r.limit),
    'X-RateLimit-Remaining': String(r.remaining),
    'X-RateLimit-Reset': String(r.resetIn),
  };
}
