import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  _resetBuckets,
  _resetClock,
  _setClock,
  checkRateLimit,
  rateLimitKeyFor,
} from './rate-limit';

const ORIGINAL = process.env.AI_RATE_LIMIT_PER_MIN;

beforeEach(() => {
  _resetBuckets();
  _resetClock();
  process.env.AI_RATE_LIMIT_PER_MIN = '6'; // 1 token a cada 10s
});

afterEach(() => {
  _resetBuckets();
  _resetClock();
  if (ORIGINAL === undefined) delete process.env.AI_RATE_LIMIT_PER_MIN;
  else process.env.AI_RATE_LIMIT_PER_MIN = ORIGINAL;
});

describe('checkRateLimit', () => {
  it('primeira chamada consome 1 token e retorna remaining=cap-1', () => {
    let t = 1_000_000;
    _setClock(() => t);
    const r = checkRateLimit('k1');
    expect(r.ok).toBe(true);
    expect(r.capacity).toBe(6);
    expect(r.remaining).toBe(5);
  });

  it('esgota após cap chamadas e bloqueia a próxima', () => {
    let t = 1_000_000;
    _setClock(() => t);
    for (let i = 0; i < 6; i++) {
      expect(checkRateLimit('k1').ok).toBe(true);
    }
    const r = checkRateLimit('k1');
    expect(r.ok).toBe(false);
    expect(r.remaining).toBe(0);
    expect(r.resetAt).toBeGreaterThan(t);
  });

  it('refill após tempo decorrido', () => {
    let t = 1_000_000;
    _setClock(() => t);
    for (let i = 0; i < 6; i++) checkRateLimit('k1');
    expect(checkRateLimit('k1').ok).toBe(false);

    // Avança 11 segundos — deve ter refill de 1 token (10s/token).
    t += 11_000;
    const r = checkRateLimit('k1');
    expect(r.ok).toBe(true);
    expect(r.remaining).toBe(0);
  });

  it('keys diferentes têm buckets isolados', () => {
    let t = 1_000_000;
    _setClock(() => t);
    for (let i = 0; i < 6; i++) checkRateLimit('a');
    expect(checkRateLimit('a').ok).toBe(false);
    expect(checkRateLimit('b').ok).toBe(true);
  });

  it('default capacity = 60 quando env ausente ou inválido', () => {
    delete process.env.AI_RATE_LIMIT_PER_MIN;
    _resetBuckets();
    const r = checkRateLimit('z');
    expect(r.capacity).toBe(60);
  });
});

describe('rateLimitKeyFor', () => {
  it('prioriza apiKey', () => {
    const req = new Request('http://x', { headers: { 'x-forwarded-for': '1.2.3.4' } });
    expect(rateLimitKeyFor(req, 'sk-abc')).toBe('key:sk-abc');
  });

  it('usa primeiro IP de x-forwarded-for', () => {
    const req = new Request('http://x', {
      headers: { 'x-forwarded-for': '9.9.9.9, 10.0.0.1' },
    });
    expect(rateLimitKeyFor(req)).toBe('ip:9.9.9.9');
  });

  it('cai em anonymous sem IP nem key', () => {
    expect(rateLimitKeyFor(new Request('http://x'))).toBe('anonymous');
  });
});
