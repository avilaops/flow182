import { describe, it, expect, beforeEach } from 'vitest';

import { aiGateway } from './gateway';
import { registerProvider, _resetRegistry } from './registry';
import type { AIProvider, ProviderRequest } from './types';

function recordingProvider(name: string, content: string): AIProvider & { calls: any[] } {
  const calls: any[] = [];
  return {
    name,
    calls,
    async healthcheck() {
      return { ok: true };
    },
    async chat(req: ProviderRequest) {
      calls.push(req);
      return { content, tokens: 42, model: req.model };
    },
    async *chatStream(req: ProviderRequest) {
      calls.push(req);
      yield { delta: content.slice(0, 3), done: false };
      yield { delta: content.slice(3), done: false };
      yield { delta: '', done: true };
    },
  } as any;
}

describe('ai/layer/gateway', () => {
  beforeEach(() => {
    _resetRegistry();
    process.env.AI_PROVIDER = 'fake';
    process.env.OLLAMA_MODEL = 'gemma3:4b';
  });

  it('routes via Router → Registry → Provider', async () => {
    const fake = recordingProvider('fake', 'hello world');
    registerProvider(fake);

    const r = await aiGateway.send({
      app: 'platform',
      mode: 'ask',
      messages: [{ role: 'user', content: 'hi' }],
      override: { model: 'fake-model' },
    });

    expect(r.content).toBe('hello world');
    expect(r.provider).toBe('fake');
    expect(r.model).toBe('fake-model');
    expect(r.tokens).toBe(42);
    expect(r.latencyMs).toBeGreaterThanOrEqual(0);
    expect((fake as any).calls).toHaveLength(1);
  });

  it('applies paramsForMode by default', async () => {
    const fake = recordingProvider('fake', 'x');
    registerProvider(fake);

    await aiGateway.send({
      app: 'p',
      mode: 'agent',
      messages: [{ role: 'user', content: 'hi' }],
      override: { model: 'm' },
    });

    const call = (fake as any).calls[0];
    expect(call.maxTokens).toBe(8192); // mode=agent
    expect(call.temperature).toBe(0.6);
  });

  it('explicit params override mode defaults', async () => {
    const fake = recordingProvider('fake', 'x');
    registerProvider(fake);

    await aiGateway.send({
      app: 'p',
      mode: 'agent',
      messages: [{ role: 'user', content: 'hi' }],
      override: { model: 'm' },
      params: { temperature: 0.1, maxTokens: 100 },
    });

    const call = (fake as any).calls[0];
    expect(call.temperature).toBe(0.1);
    expect(call.maxTokens).toBe(100);
  });

  it('streams chunks via chatStream', async () => {
    const fake = recordingProvider('fake', 'streamed-content');
    registerProvider(fake);

    const chunks: string[] = [];
    let done = false;
    for await (const c of aiGateway.stream({
      app: 'p',
      mode: 'ask',
      messages: [{ role: 'user', content: 'hi' }],
      override: { model: 'm' },
    })) {
      if (c.delta) chunks.push(c.delta);
      if (c.done) done = true;
    }
    expect(chunks.join('')).toBe('streamed-content');
    expect(done).toBe(true);
  });

  it('falls back to chat() when provider has no chatStream', async () => {
    const noStream: AIProvider = {
      name: 'fake',
      async healthcheck() {
        return { ok: true };
      },
      async chat() {
        return { content: 'whole-response', tokens: 1, model: 'm' };
      },
    };
    registerProvider(noStream);

    const out: string[] = [];
    let done = false;
    for await (const c of aiGateway.stream({
      app: 'p',
      mode: 'ask',
      messages: [{ role: 'user', content: 'hi' }],
      override: { model: 'm' },
    })) {
      if (c.delta) out.push(c.delta);
      if (c.done) done = true;
    }
    expect(out.join('')).toBe('whole-response');
    expect(done).toBe(true);
  });

  it('healthcheck delegates to provider', async () => {
    const fake = recordingProvider('fake', 'x');
    registerProvider(fake);
    const h = await aiGateway.healthcheck('fake');
    expect(h.ok).toBe(true);
  });

  it('records single attempt on success', async () => {
    const fake = recordingProvider('fake', 'hi');
    registerProvider(fake);
    const r = await aiGateway.send({
      app: 'p',
      mode: 'ask',
      messages: [{ role: 'user', content: 'hi' }],
      override: { model: 'm' },
    });
    expect(r.attempts).toHaveLength(1);
    expect(r.attempts[0]).toMatchObject({ provider: 'fake', model: 'm' });
    expect(r.attempts[0].error).toBeUndefined();
  });
});

// ────────────────────────────────────────────────────────────────────
// Fallback chain tests (Fase B5)
// ────────────────────────────────────────────────────────────────────

function failingProvider(name: string, msg = 'boom'): AIProvider {
  return {
    name,
    async healthcheck() {
      return { ok: false, detail: msg };
    },
    async chat() {
      throw new Error(msg);
    },
  };
}

describe('ai/layer/gateway · fallback chain', () => {
  beforeEach(() => {
    _resetRegistry();
    // Usa nomes reconhecidos pelo defaultModelFor (ollama/groq/openai)
    // para não cair no throw de provider desconhecido.
    process.env.AI_PROVIDER = 'ollama';
    process.env.OLLAMA_MODEL = 'fake-ollama-model';
    process.env.GROQ_MODEL = 'fake-groq-model';
    process.env.OPENAI_MODEL = 'fake-openai-model';
  });

  it('falls back to secondary when primary throws', async () => {
    process.env.AI_FALLBACK_PROVIDERS = 'groq';
    registerProvider(failingProvider('ollama', 'ollama-down'));
    registerProvider(recordingProvider('groq', 'recovered'));

    const r = await aiGateway.send({
      app: 'platform',
      mode: 'ask',
      messages: [{ role: 'user', content: 'hi' }],
    });

    expect(r.content).toBe('recovered');
    expect(r.provider).toBe('groq');
    expect(r.attempts).toHaveLength(2);
    expect(r.attempts[0]).toMatchObject({ provider: 'ollama', error: 'ollama-down' });
    expect(r.attempts[1]).toMatchObject({ provider: 'groq' });
    expect(r.attempts[1].error).toBeUndefined();

    delete process.env.AI_FALLBACK_PROVIDERS;
  });

  it('throws aggregate when all providers fail', async () => {
    process.env.AI_FALLBACK_PROVIDERS = 'groq';
    registerProvider(failingProvider('ollama', 'ollama-down'));
    registerProvider(failingProvider('groq', 'groq-down'));

    let caught: any = null;
    try {
      await aiGateway.send({
        app: 'platform',
        mode: 'ask',
        messages: [{ role: 'user', content: 'hi' }],
      });
    } catch (e) {
      caught = e;
    }

    expect(caught).toBeInstanceOf(Error);
    expect(caught.message).toMatch(/all providers failed/);
    expect(caught.attempts).toHaveLength(2);
    expect(caught.attempts[0]).toMatchObject({ provider: 'ollama', error: 'ollama-down' });
    expect(caught.attempts[1]).toMatchObject({ provider: 'groq', error: 'groq-down' });

    delete process.env.AI_FALLBACK_PROVIDERS;
  });

  it('skips fallback when override is set (debug intent)', async () => {
    process.env.AI_FALLBACK_PROVIDERS = 'groq';
    registerProvider(failingProvider('ollama', 'ollama-down'));
    registerProvider(recordingProvider('groq', 'should-not-be-used'));

    let caught: any = null;
    try {
      await aiGateway.send({
        app: 'platform',
        mode: 'ask',
        messages: [{ role: 'user', content: 'hi' }],
        override: { provider: 'ollama', model: 'm' },
      });
    } catch (e) {
      caught = e;
    }

    expect(caught).toBeInstanceOf(Error);
    expect(caught.attempts).toHaveLength(1);
    expect(caught.attempts[0].provider).toBe('ollama');

    delete process.env.AI_FALLBACK_PROVIDERS;
  });

  it('skips unregistered providers in fallback chain', async () => {
    process.env.AI_FALLBACK_PROVIDERS = 'openai,groq';
    registerProvider(failingProvider('ollama', 'down'));
    // openai NÃO registrado — deve ser ignorado silenciosamente
    registerProvider(recordingProvider('groq', 'final'));

    const r = await aiGateway.send({
      app: 'platform',
      mode: 'ask',
      messages: [{ role: 'user', content: 'hi' }],
    });

    expect(r.provider).toBe('groq');
    expect(r.attempts.map((a) => a.provider)).toEqual(['ollama', 'groq']);

    delete process.env.AI_FALLBACK_PROVIDERS;
  });

  it('deduplicates primary from fallback chain', async () => {
    process.env.AI_FALLBACK_PROVIDERS = 'ollama,groq';
    registerProvider(failingProvider('ollama', 'down'));
    registerProvider(recordingProvider('groq', 'ok'));

    const r = await aiGateway.send({
      app: 'platform',
      mode: 'ask',
      messages: [{ role: 'user', content: 'hi' }],
    });

    // ollama aparece 1x (primário), groq 1x — não 3 tentativas
    expect(r.attempts).toHaveLength(2);

    delete process.env.AI_FALLBACK_PROVIDERS;
  });
});

