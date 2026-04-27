import 'server-only';
import type { NextRequest } from 'next/server';

/**
 * observability.ts — Phase 05
 *
 * Best-effort, IN-MEMORY request logger + ring buffer. Single-process
 * only; if Flow182 ever scales to >1 instance horizontally, swap the
 * buffer for Redis (or a SaaS log sink). The interface stays the same.
 *
 * Usage:
 *   const tag = requestLogger(req);
 *   // ... do work ...
 *   tag.finish(200, { userId: user.id });
 *
 * Or wrap a handler:
 *   return withObservability(req, async (tag) => {
 *     tag.userId = user.id;
 *     return apiOk(...);
 *   });
 */

export type RequestRecord = {
  id: string;
  /** Unix ms when request started. */
  ts: number;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  userId?: number;
  error?: string;
};

export type RequestTag = {
  readonly id: string;
  readonly start: number;
  readonly method: string;
  readonly path: string;
  userId?: number;
  /**
   * Persist the record. Calling twice is a no-op (only first call counts).
   * `extra.userId` overrides `tag.userId` set after the fact.
   */
  finish(status: number, extra?: { error?: string; userId?: number }): void;
};

const BUFFER_LIMIT = 500;

declare global {
  // eslint-disable-next-line no-var
  var __flowObservability: { buffer: RequestRecord[]; cursor: number } | undefined;
}

const store =
  global.__flowObservability ??
  (global.__flowObservability = { buffer: [], cursor: 0 });

function pushRecord(rec: RequestRecord) {
  if (store.buffer.length < BUFFER_LIMIT) {
    store.buffer.push(rec);
  } else {
    store.buffer[store.cursor] = rec;
    store.cursor = (store.cursor + 1) % BUFFER_LIMIT;
  }
}

const HEX = '0123456789abcdef';
function makeId(): string {
  // ULID-ish: base36 timestamp + 6 random hex chars. No deps.
  const ts = Date.now().toString(36);
  let rand = '';
  for (let i = 0; i < 6; i++) rand += HEX[Math.floor(Math.random() * 16)];
  return `${ts}-${rand}`;
}

function safePath(req: NextRequest, override?: string): string {
  if (override) return override;
  try {
    return new URL(req.url).pathname;
  } catch {
    return req.nextUrl?.pathname || '/';
  }
}

export function requestLogger(
  req: NextRequest,
  ctx?: { userId?: number; path?: string },
): RequestTag {
  const id = makeId();
  const start = Date.now();
  const method = req.method;
  const path = safePath(req, ctx?.path);
  let finished = false;

  const tag: RequestTag = {
    id,
    start,
    method,
    path,
    userId: ctx?.userId,
    finish(status, extra) {
      if (finished) return;
      finished = true;
      const userId = extra?.userId ?? tag.userId;
      pushRecord({
        id,
        ts: start,
        method,
        path,
        status,
        durationMs: Date.now() - start,
        userId,
        error: extra?.error,
      });
    },
  };
  return tag;
}

/**
 * Convenience wrapper for routes that return a `Response`. Captures the
 * status code automatically and ensures `finish()` is always called even
 * on thrown errors.
 */
export async function withObservability<R extends Response>(
  req: NextRequest,
  handler: (tag: RequestTag) => Promise<R>,
  ctx?: { userId?: number; path?: string },
): Promise<R> {
  const tag = requestLogger(req, ctx);
  try {
    const res = await handler(tag);
    tag.finish(res.status);
    return res;
  } catch (e: any) {
    tag.finish(500, { error: String(e?.message || e) });
    throw e;
  }
}

/**
 * Returns the most recent `limit` request records, newest first.
 * Default 100, max 500.
 */
export function getRecentRequests(limit = 100): RequestRecord[] {
  const cap = Math.min(Math.max(limit, 1), BUFFER_LIMIT);
  // Reconstruct chronological order from the ring buffer.
  let chronological: RequestRecord[];
  if (store.buffer.length < BUFFER_LIMIT) {
    chronological = store.buffer.slice();
  } else {
    chronological = store.buffer
      .slice(store.cursor)
      .concat(store.buffer.slice(0, store.cursor));
  }
  return chronological.slice(-cap).reverse();
}

export type RouteAggregate = {
  route: string;
  count: number;
  errorRate: number;
  p50: number;
  p95: number;
};

function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

/**
 * Aggregates the in-memory buffer by `${method} ${path}`.
 * Latency percentiles are over all recorded requests for that route.
 */
export function aggregateRoutes(): RouteAggregate[] {
  const groups = new Map<string, { dur: number[]; errors: number; count: number }>();
  for (const r of store.buffer) {
    const key = `${r.method} ${r.path}`;
    const g = groups.get(key) ?? { dur: [], errors: 0, count: 0 };
    g.count++;
    g.dur.push(r.durationMs);
    if (r.status >= 500) g.errors++;
    groups.set(key, g);
  }
  const out: RouteAggregate[] = [];
  for (const [route, g] of groups) {
    const sorted = g.dur.slice().sort((a, b) => a - b);
    out.push({
      route,
      count: g.count,
      errorRate: g.count ? g.errors / g.count : 0,
      p50: percentile(sorted, 50),
      p95: percentile(sorted, 95),
    });
  }
  out.sort((a, b) => b.count - a.count);
  return out;
}
