import { describe, it, expect, beforeEach } from 'vitest';

import { streamWithContext } from './stream-with-context';
import { registerProvider, _resetRegistry } from '../layer/registry';
import { _resetSecurityResolver } from './security';
import { _resetRagSearcher } from './rag';
import { _resetToolRegistry } from './mcp';
import { _resetMemoryStore } from './memory';
import type {
  AIProvider,
  AIStreamChunk,
  ProviderRequest,
} from '../layer/types';

function streamingProvider(name: string, parts: string[]): AIProvider {
  return {
    name,
    async healthcheck() {
      return { ok: true };
    },
    async chat(req: ProviderRequest) {
      return { content: parts.join(''), tokens: 0, model: req.model };
    },
    async *chatStream(_req: ProviderRequest): AsyncIterable<AIStreamChunk> {
      for (const p of parts) yield { delta: p, done: false };
      yield { delta: '', done: true };
    },
  };
}

function nonStreamingProvider(name: string, content: string): AIProvider {
  return {
    name,
    async healthcheck() {
      return { ok: true };
    },
    async chat(req: ProviderRequest) {
      return { content, tokens: 0, model: req.model };
    },
  };
}

const baseReq = {
  app: 'flow182',
  userId: 'u1',
  mode: 'ask' as const,
  messages: [{ role: 'user' as const, content: 'oi' }],
};

describe('context/streamWithContext', () => {
  let envSnap: Record<string, string | undefined>;

  beforeEach(() => {
    envSnap = {
      AI_PROVIDER: process.env.AI_PROVIDER,
      AI_FALLBACK_PROVIDERS: process.env.AI_FALLBACK_PROVIDERS,
    };
    process.env.AI_PROVIDER = 'ollama';
    delete process.env.AI_FALLBACK_PROVIDERS;
    _resetRegistry();
    _resetSecurityResolver();
    _resetRagSearcher();
    _resetToolRegistry();
    _resetMemoryStore();
    return () => {
      for (const [k, v] of Object.entries(envSnap)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    };
  });

  it('streama chunks do provider e termina com done=true', async () => {
    registerProvider(streamingProvider('ollama', ['Hel', 'lo, ', 'world']));
    const chunks: string[] = [];
    let done = false;
    for await (const c of streamWithContext(baseReq)) {
      chunks.push(c.delta);
      if (c.done) done = true;
    }
    expect(chunks.join('')).toBe('Hello, world');
    expect(done).toBe(true);
  });

  it('chama onContext UMA vez antes do primeiro chunk', async () => {
    registerProvider(streamingProvider('ollama', ['a', 'b']));
    const seenCtx: unknown[] = [];
    let firstChunkSeen = false;
    for await (const c of streamWithContext(baseReq, {
      onContext: (ctx) => {
        if (!firstChunkSeen) seenCtx.push(ctx);
      },
    })) {
      if (c.delta) firstChunkSeen = true;
    }
    expect(seenCtx).toHaveLength(1);
    expect((seenCtx[0] as any).meta.app).toBe('flow182');
  });

  it('substitui system message do request pelo compilado', async () => {
    let received: ProviderRequest | undefined;
    registerProvider({
      name: 'ollama',
      async healthcheck() {
        return { ok: true };
      },
      async chat() {
        return { content: '', tokens: 0, model: 'm' };
      },
      async *chatStream(req: ProviderRequest) {
        received = req;
        yield { delta: 'x', done: false };
        yield { delta: '', done: true };
      },
    });
    for await (const _c of streamWithContext({
      ...baseReq,
      messages: [
        { role: 'system', content: 'antigo' },
        { role: 'user', content: 'oi' },
      ],
    })) {
      // drain
    }
    expect(received?.messages[0].role).toBe('system');
    expect(received?.messages[0].content).not.toBe('antigo');
    expect(received?.messages[0].content).toMatch(/Flow182/);
  });

  it('cai em fallback simulado quando provider não tem chatStream', async () => {
    registerProvider(nonStreamingProvider('ollama', 'resposta inteira'));
    const chunks: string[] = [];
    for await (const c of streamWithContext(baseReq)) {
      chunks.push(c.delta);
    }
    expect(chunks.join('')).toBe('resposta inteira');
  });
});
