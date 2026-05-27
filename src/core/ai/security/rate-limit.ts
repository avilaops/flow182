import 'server-only';

/**
 * Rate limit em memória — token bucket simples.
 *
 * Cada `key` (api-key OU IP) tem um bucket com capacidade
 * `AI_RATE_LIMIT_PER_MIN` (default 60). Refill linear: 1 token a cada
 * `60_000 / capacity` ms.
 *
 * Estado é per-process. Em produção (multi-instância) trocar por Redis,
 * mas o contrato fica igual.
 */

type Bucket = { tokens: number; lastRefill: number };

const buckets = new Map<string, Bucket>();

function capacity(): number {
  const v = Number(process.env.AI_RATE_LIMIT_PER_MIN);
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 60;
}

function nowFn(): number {
  return Date.now();
}

let now: () => number = nowFn;

/** Para tests: substitui o relógio. Default = `Date.now`. */
export function _setClock(fn: () => number): void {
  now = fn;
}

export function _resetClock(): void {
  now = nowFn;
}

/** Para tests: zera todos os buckets. */
export function _resetBuckets(): void {
  buckets.clear();
}

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: number;
  capacity: number;
};

/**
 * Tenta consumir 1 token de `key`. Retorna `ok=false` quando esgotado.
 *
 * `resetAt`: timestamp ms em que o próximo token será emitido.
 */
export function checkRateLimit(key: string): RateLimitResult {
  const cap = capacity();
  const refillMs = 60_000 / cap;
  const t = now();

  let b = buckets.get(key);
  if (!b) {
    b = { tokens: cap, lastRefill: t };
    buckets.set(key, b);
  }

  // Refill linear baseado em tempo decorrido.
  const elapsed = t - b.lastRefill;
  if (elapsed > 0) {
    const refill = Math.floor(elapsed / refillMs);
    if (refill > 0) {
      b.tokens = Math.min(cap, b.tokens + refill);
      b.lastRefill += refill * refillMs;
    }
  }

  if (b.tokens <= 0) {
    return {
      ok: false,
      remaining: 0,
      resetAt: b.lastRefill + refillMs,
      capacity: cap,
    };
  }

  b.tokens -= 1;
  return {
    ok: true,
    remaining: b.tokens,
    resetAt: b.lastRefill + refillMs * (cap - b.tokens),
    capacity: cap,
  };
}

/**
 * Helper: extrai a key do request para rate-limit.
 * Prioridade: api-key > x-forwarded-for > 'anonymous'.
 */
export function rateLimitKeyFor(req: Request, apiKey?: string): string {
  if (apiKey) return `key:${apiKey}`;
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return `ip:${fwd.split(',')[0].trim()}`;
  return 'anonymous';
}
