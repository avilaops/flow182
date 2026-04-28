import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { DirectBackend } from './direct';
import { PlatformNotImplementedError } from '../types';
import { registerProvider, _resetRegistry } from '@/core/ai/layer/registry';
import type { AIProvider, ProviderRequest } from '@/core/ai/layer';

/** Provider fake registrado sob nome `ollama` para satisfazer o defaultModelFor do Router. */
function fakeOllama(content: string): AIProvider & { calls: ProviderRequest[] } {
  const calls: ProviderRequest[] = [];
  return {
    name: 'ollama',
    calls,
    async healthcheck() {
      return { ok: true };
    },
    async chat(req: ProviderRequest) {
      calls.push(req);
      return { content, tokens: 99, model: req.model };
    },
  } as any;
}

describe('platform/backends/DirectBackend (B1 migration)', () => {
  let envSnap: Record<string, string | undefined>;

  beforeEach(() => {
    _resetRegistry();
    envSnap = {
      AI_PROVIDER: process.env.AI_PROVIDER,
      OLLAMA_MODEL: process.env.OLLAMA_MODEL,
      AI_FALLBACK_PROVIDERS: process.env.AI_FALLBACK_PROVIDERS,
    };
    process.env.AI_PROVIDER = 'ollama';
    process.env.OLLAMA_MODEL = 'fake-ollama-model';
    delete process.env.AI_FALLBACK_PROVIDERS;
  });

  afterEach(() => {
    for (const [k, v] of Object.entries(envSnap)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it('complete() returns CompleteResult shape (assinatura antiga preservada)', async () => {
    registerProvider(fakeOllama('hello from fake'));
    const backend = new DirectBackend();

    const r = await backend.complete({
      messages: [{ role: 'user', content: 'oi' }],
    });

    expect(r).toMatchObject({
      content: 'hello from fake',
      totalTokens: 99,
      modelUsed: 'fake-ollama-model',
    });
  });

  it('forwards temperature and maxTokens via params', async () => {
    const fake = fakeOllama('x');
    registerProvider(fake);
    const backend = new DirectBackend();

    await backend.complete({
      messages: [{ role: 'user', content: 'oi' }],
      temperature: 0.1,
      maxTokens: 42,
    });

    expect((fake as any).calls[0]).toMatchObject({ temperature: 0.1, maxTokens: 42 });
  });

  it('capability=quality → mode=agent (mais tokens)', async () => {
    const fake = fakeOllama('x');
    registerProvider(fake);
    const backend = new DirectBackend();

    await backend.complete({
      messages: [{ role: 'user', content: 'oi' }],
      capability: 'quality',
    });

    // mode=agent → maxTokens=8192 (default do paramsForMode)
    expect((fake as any).calls[0].maxTokens).toBe(8192);
  });

  it('capability=fast (default) → mode=ask (poucos tokens)', async () => {
    const fake = fakeOllama('x');
    registerProvider(fake);
    const backend = new DirectBackend();

    await backend.complete({
      messages: [{ role: 'user', content: 'oi' }],
    });

    // mode=ask → maxTokens=1024
    expect((fake as any).calls[0].maxTokens).toBe(1024);
  });

  it('modelUsed reflete o provider que efetivamente respondeu (não hardcode)', async () => {
    process.env.AI_FALLBACK_PROVIDERS = 'groq';
    process.env.GROQ_MODEL = 'fake-groq-model';

    // ollama falha, groq responde
    registerProvider({
      name: 'ollama',
      async healthcheck() {
        return { ok: false };
      },
      async chat() {
        throw new Error('ollama down');
      },
    });
    registerProvider({
      name: 'groq',
      async healthcheck() {
        return { ok: true };
      },
      async chat(req) {
        return { content: 'recovered', tokens: 7, model: req.model };
      },
    });

    const backend = new DirectBackend();
    const r = await backend.complete({ messages: [{ role: 'user', content: 'oi' }] });

    expect(r.content).toBe('recovered');
    expect(r.modelUsed).toBe('fake-groq-model');
    expect(r.totalTokens).toBe(7);
  });

  it('embed() ainda lança PlatformNotImplementedError', async () => {
    const backend = new DirectBackend();
    await expect(backend.embed({ texts: ['x'] })).rejects.toBeInstanceOf(
      PlatformNotImplementedError
    );
  });

  it('runTool() ainda lança PlatformNotImplementedError', async () => {
    const backend = new DirectBackend();
    await expect(
      backend.runTool({ tool: 't', args: {} })
    ).rejects.toBeInstanceOf(PlatformNotImplementedError);
  });
});
