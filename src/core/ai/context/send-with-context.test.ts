import { describe, it, expect, beforeEach } from 'vitest';

import { sendWithContext } from './send-with-context';
import { registerProvider, _resetRegistry } from '../layer/registry';
import {
  setSecurityResolver,
  _resetSecurityResolver,
} from './security';
import {
  setRagSearcher,
  _resetRagSearcher,
  InMemoryRagSearcher,
} from './rag';
import {
  registerTool,
  _resetToolRegistry,
} from './mcp';
import {
  _resetMemoryStore,
} from './memory';
import type { AIProvider, AIRequest, ProviderRequest } from '../layer/types';

function recordingProvider(name: string): AIProvider & { calls: ProviderRequest[] } {
  const calls: ProviderRequest[] = [];
  return {
    name,
    calls,
    async healthcheck() {
      return { ok: true };
    },
    async chat(req: ProviderRequest) {
      calls.push(req);
      return { content: 'ok', tokens: 7, model: req.model };
    },
  } as any;
}

describe('context/sendWithContext', () => {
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

  const baseReq: AIRequest = {
    app: 'flow182',
    userId: 'u1',
    mode: 'ask',
    messages: [{ role: 'user', content: 'oi' }],
  };

  it('substitui system message do request pelo compilado', async () => {
    const p = recordingProvider('ollama');
    registerProvider(p);

    const reqWithSystem: AIRequest = {
      ...baseReq,
      messages: [
        { role: 'system', content: 'sistema antigo' },
        { role: 'user', content: 'oi' },
      ],
    };
    const r = await sendWithContext(reqWithSystem);
    expect(r.content).toBe('ok');
    const sent = p.calls[0].messages;
    // Primeiro deve ser o system compilado, NUNCA "sistema antigo".
    expect(sent[0].role).toBe('system');
    expect(sent[0].content).not.toBe('sistema antigo');
    expect(sent[0].content).toMatch(/Flow182/);
    // User message preservada.
    expect(sent[1]).toEqual({ role: 'user', content: 'oi' });
  });

  it('inclui RAG e tools no system message quando autorizados', async () => {
    const p = recordingProvider('ollama');
    registerProvider(p);

    setRagSearcher(
      new InMemoryRagSearcher([
        { id: 'a', scope: 'public', source: 'docs/a.md', content: 'fato relevante', score: 0.9 },
      ]),
    );
    registerTool({ name: 'db.read', description: 'Read row', parameters: {} });
    setSecurityResolver({
      async resolve() {
        return { allowedScopes: ['public'], allowedTools: ['db.read'] };
      },
    });

    const r = await sendWithContext(baseReq);
    const system = p.calls[0].messages[0].content;
    expect(system).toMatch(/fato relevante/);
    expect(system).toMatch(/db\.read: Read row/);
    expect(r.context.tools.map((t) => t.name)).toEqual(['db.read']);
    expect(r.context.ragChunks).toHaveLength(1);
  });

  it('retorna AIResponse + context para auditoria', async () => {
    registerProvider(recordingProvider('ollama'));
    const r = await sendWithContext(baseReq);
    expect(r.provider).toBe('ollama');
    expect(r.attempts).toHaveLength(1);
    expect(r.context.meta.app).toBe('flow182');
    expect(r.context.meta.scopes).toContain('user:u1');
  });
});
