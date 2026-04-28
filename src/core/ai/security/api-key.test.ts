import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { checkApiKeyOptional } from './api-key';

const ORIGINAL = process.env.AI_API_KEYS;

afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.AI_API_KEYS;
  else process.env.AI_API_KEYS = ORIGINAL;
});

describe('checkApiKeyOptional', () => {
  it('libera tudo quando AI_API_KEYS não está setado', () => {
    delete process.env.AI_API_KEYS;
    const r = checkApiKeyOptional(new Request('http://x'));
    expect(r.ok).toBe(true);
  });

  it('exige header quando AI_API_KEYS está setado', () => {
    process.env.AI_API_KEYS = 'k1,k2';
    const r = checkApiKeyOptional(new Request('http://x'));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(401);
    expect(r.error).toBe('missing_api_key');
  });

  it('valida chave correta', () => {
    process.env.AI_API_KEYS = 'k1,k2';
    const req = new Request('http://x', { headers: { 'x-ai-key': 'k2' } });
    const r = checkApiKeyOptional(req);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.key).toBe('k2');
  });

  it('rejeita chave inválida', () => {
    process.env.AI_API_KEYS = 'k1,k2';
    const req = new Request('http://x', { headers: { 'x-ai-key': 'wrong' } });
    const r = checkApiKeyOptional(req);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toBe('invalid_api_key');
  });

  it('ignora vírgulas extras / espaços no env', () => {
    process.env.AI_API_KEYS = ' k1 , , k2 ';
    const req = new Request('http://x', { headers: { 'x-ai-key': 'k1' } });
    expect(checkApiKeyOptional(req).ok).toBe(true);
  });
});
