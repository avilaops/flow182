import 'server-only';

/**
 * cache.ts — Phase 05
 *
 * Memory-first cache with a Redis-compatible interface. Default driver is
 * `memory` (single-process Map + setTimeout expiry). Switch to Redis later
 * by:
 *   1) `npm i ioredis`
 *   2) implement `RedisCache` below using ioredis (interface is identical
 *      to ioredis: `await client.get`, `await client.set(key, JSON, 'EX', ttl)`,
 *      `await client.del`).
 *   3) set env `CACHE_DRIVER=redis` and `REDIS_URL=...`.
 *
 * IMPORTANT: cache is a best-effort optimization, not a source of truth.
 * Never store anything that can't be re-derived from Postgres.
 */

export interface Cache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSec?: number): Promise<void>;
  del(key: string): Promise<void>;
}

type Entry = { value: unknown; expiresAt: number | null; timer: NodeJS.Timeout | null };

export class MemoryCache implements Cache {
  private store = new Map<string, Entry>();

  async get<T>(key: string): Promise<T | null> {
    const e = this.store.get(key);
    if (!e) return null;
    if (e.expiresAt !== null && e.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return e.value as T;
  }

  async set<T>(key: string, value: T, ttlSec?: number): Promise<void> {
    const prev = this.store.get(key);
    if (prev?.timer) clearTimeout(prev.timer);
    const expiresAt = ttlSec && ttlSec > 0 ? Date.now() + ttlSec * 1000 : null;
    let timer: NodeJS.Timeout | null = null;
    if (ttlSec && ttlSec > 0) {
      timer = setTimeout(() => {
        this.store.delete(key);
      }, ttlSec * 1000);
      // Don't keep the event loop alive just for a cache eviction.
      if (typeof timer.unref === 'function') timer.unref();
    }
    this.store.set(key, { value, expiresAt, timer });
  }

  async del(key: string): Promise<void> {
    const prev = this.store.get(key);
    if (prev?.timer) clearTimeout(prev.timer);
    this.store.delete(key);
  }
}

/**
 * Stub for the future Redis driver. Currently throws so it's obvious when
 * someone flips CACHE_DRIVER without wiring ioredis.
 */
class RedisCacheStub implements Cache {
  async get<T>(_key: string): Promise<T | null> {
    throw new Error('redis_not_configured');
  }
  async set<T>(_k: string, _v: T, _t?: number): Promise<void> {
    throw new Error('redis_not_configured');
  }
  async del(_k: string): Promise<void> {
    throw new Error('redis_not_configured');
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __flowCache: Cache | undefined;
}

function pickCache(): Cache {
  const driver = (process.env.CACHE_DRIVER || 'memory').toLowerCase();
  switch (driver) {
    case 'redis':
      return new RedisCacheStub();
    case 'memory':
    default:
      return new MemoryCache();
  }
}

export const cache: Cache = global.__flowCache ?? (global.__flowCache = pickCache());

/**
 * `withCache(key, ttl, fn)` — read-through helper. Returns the cached value
 * if present, otherwise computes via `fn`, stores it, and returns it.
 *
 * Failures from the cache backend (e.g. RedisCacheStub) NEVER propagate:
 * the function falls back to computing fresh. This keeps caching strictly
 * additive — removing the cache layer never breaks correctness.
 */
export async function withCache<T>(
  key: string,
  ttlSec: number,
  fn: () => Promise<T>,
): Promise<T> {
  try {
    const hit = await cache.get<T>(key);
    if (hit !== null && hit !== undefined) return hit;
  } catch {
    // best-effort: ignore and recompute
  }
  const fresh = await fn();
  try {
    await cache.set(key, fresh, ttlSec);
  } catch {
    // best-effort: ignore failures
  }
  return fresh;
}
