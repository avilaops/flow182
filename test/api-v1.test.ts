/**
 * Smoke tests para endpoints /api/v1
 *
 * Valida que os endpoints críticos respondem corretamente
 * e seguem o formato padronizado v1.
 */

import { describe, it, expect } from 'vitest';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3183';

describe('/api/v1/health', () => {
  it('should return ok status', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/health`);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toHaveProperty('status', 'ok');
    expect(data).toHaveProperty('version', 'v1');
    expect(data).toHaveProperty('service', 'flow182');
    expect(data).toHaveProperty('timestamp');
    expect(data).toHaveProperty('database');
    expect(data.database).toHaveProperty('status');
  });

  it('should have database latency metric', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/health`);
    const data = await res.json();

    expect(data.database).toHaveProperty('latencyMs');
    expect(typeof data.database.latencyMs).toBe('number');
    expect(data.database.latencyMs).toBeGreaterThan(0);
  });
});

describe('/api/v1/projects', () => {
  it('should require authentication', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/projects`);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data).toHaveProperty('success', false);
    expect(data).toHaveProperty('error', 'unauthenticated');
  });

  it('POST should require authentication', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Project' }),
    });
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data).toHaveProperty('success', false);
    expect(data).toHaveProperty('error', 'unauthenticated');
  });
});

describe('/api/v1/ai/chat', () => {
  it('GET should return provider info', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/ai/chat`);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toHaveProperty('success', true);
    expect(data).toHaveProperty('data');
    expect(data).toHaveProperty('meta');
    expect(data.meta).toHaveProperty('version', 'v1');
    expect(data.data).toHaveProperty('provider');
    expect(data.data).toHaveProperty('model');
  });

  it('POST should require authentication or API key', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'test' }),
    });

    // Pode ser 401 (sem auth) ou 429 (rate limit)
    expect([401, 429]).toContain(res.status);
    const data = await res.json();
    expect(data).toHaveProperty('success', false);
  });
});

describe('/api/v1/build', () => {
  it('POST should require authentication', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/build`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'Build a landing page' }),
    });

    expect([401, 429]).toContain(res.status);
    const data = await res.json();
    expect(data).toHaveProperty('success');
  });
});

describe('/api/v1/ai/agent', () => {
  it('GET should return public agent metadata', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/ai/agent`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('meta');
    expect(data.meta).toHaveProperty('version', 'v1');
  });

  it('POST should require authentication or automation token', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/ai/agent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentType: 'code-review', query: 'noop' }),
    });
    expect([401, 429]).toContain(res.status);
    const data = await res.json();
    expect(data).toHaveProperty('success', false);
  });

  it('POST with invalid bearer token → 401', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/ai/agent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        authorization: 'Bearer invalid-token-xyz',
      },
      body: JSON.stringify({ agentType: 'code-review', query: 'noop' }),
    });
    expect([401, 429]).toContain(res.status);
  });
});

describe('/api/v1/ai/generate', () => {
  it('GET should return endpoint info', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/ai/generate`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('meta');
    expect(data.meta).toHaveProperty('version', 'v1');
  });

  it('POST should require authentication', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/ai/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'hello' }),
    });
    expect([401, 429]).toContain(res.status);
    const data = await res.json();
    expect(data).toHaveProperty('success', false);
  });
});

describe('/api/v1/ai/image', () => {
  it('GET should return endpoint info', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/ai/image`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('meta');
    expect(data.meta).toHaveProperty('version', 'v1');
  });

  it('POST should require authentication', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/ai/image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'a cat' }),
    });
    expect([401, 429]).toContain(res.status);
    const data = await res.json();
    expect(data).toHaveProperty('success', false);
  });
});

describe('Response format consistency', () => {
  it('all v1 endpoints should have meta.version', async () => {
    const endpoints = [
      { url: '/api/v1/health', method: 'GET' },
      { url: '/api/v1/ai/chat', method: 'GET' },
      { url: '/api/v1/ai/agent', method: 'GET' },
      { url: '/api/v1/ai/generate', method: 'GET' },
      { url: '/api/v1/ai/image', method: 'GET' },
    ];

    for (const { url, method } of endpoints) {
      const res = await fetch(`${BASE_URL}${url}`, { method });
      const data = await res.json();

      expect(data).toHaveProperty('meta');
      expect(data.meta).toHaveProperty('version', 'v1');
      expect(data.meta).toHaveProperty('timestamp');
    }
  });

  it('error responses should have success:false', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/projects`);
    const data = await res.json();

    expect(data).toHaveProperty('success', false);
    expect(data).toHaveProperty('error');
  });
});
