import { describe, it, expect, beforeEach } from 'vitest';

import { buildContext } from './builder';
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
  setMemoryStore,
  _resetMemoryStore,
  InMemoryMemoryStore,
} from './memory';
import type { AIRequest } from '../layer/types';
import type { MemoryEntry, RagChunk } from './types';

const baseReq: AIRequest = {
  app: 'flow182',
  userId: 'u1',
  mode: 'ask',
  messages: [
    { role: 'user', content: 'como funciona billing?' },
  ],
};

describe('context/builder', () => {
  beforeEach(() => {
    _resetSecurityResolver();
    _resetRagSearcher();
    _resetToolRegistry();
    _resetMemoryStore();
  });

  it('default: monta BuiltContext mínimo (Noop em tudo)', async () => {
    const ctx = await buildContext(baseReq);
    expect(ctx.systemPrompt).toMatch(/Flow182/);
    expect(ctx.userPrompt).toBe('como funciona billing?');
    expect(ctx.ragChunks).toEqual([]);
    expect(ctx.tools).toEqual([]);
    expect(ctx.memory).toEqual([]);
    expect(ctx.meta.scopes).toContain('public');
    expect(ctx.meta.scopes).toContain('app:flow182');
    expect(ctx.meta.scopes).toContain('user:u1');
  });

  it('respeita topK por mode (agent=12, ask/edit=6)', async () => {
    const chunks: RagChunk[] = Array.from({ length: 20 }, (_, i) => ({
      id: `c${i}`,
      scope: 'public',
      source: `s${i}`,
      content: `billing ${i}`,
      score: 0.5,
    }));
    setRagSearcher(new InMemoryRagSearcher(chunks));

    const ask = await buildContext({ ...baseReq, mode: 'ask' });
    const edit = await buildContext({ ...baseReq, mode: 'edit' });
    const agent = await buildContext({ ...baseReq, mode: 'agent' });

    expect(ask.ragChunks).toHaveLength(6);
    expect(edit.ragChunks).toHaveLength(6);
    expect(agent.ragChunks).toHaveLength(12);
  });

  it('opts.topK sobrescreve default por mode', async () => {
    const chunks: RagChunk[] = Array.from({ length: 5 }, (_, i) => ({
      id: `c${i}`,
      scope: 'public',
      source: `s${i}`,
      content: 'x',
      score: 0.5,
    }));
    setRagSearcher(new InMemoryRagSearcher(chunks));
    const ctx = await buildContext(baseReq, { topK: 2 });
    expect(ctx.ragChunks).toHaveLength(2);
  });

  it('opts.query sobrescreve última mensagem user', async () => {
    const chunks: RagChunk[] = [
      { id: 'a', scope: 'public', source: 's', content: 'foobar', score: 0.5 },
      { id: 'b', scope: 'public', source: 's', content: 'bazqux', score: 0.5 },
    ];
    setRagSearcher(new InMemoryRagSearcher(chunks));
    const ctx = await buildContext(baseReq, { query: 'foobar' });
    expect(ctx.userPrompt).toBe('foobar');
    expect(ctx.ragChunks[0].id).toBe('a');
  });

  it('NUNCA expõe tool fora da allowlist da Security', async () => {
    registerTool({ name: 'db.read', description: 'Read row', parameters: {} });
    registerTool({ name: 'admin.dangerous', description: 'Drop table', parameters: {} });
    // Default Security retorna allowedTools=[] → nada deve aparecer.
    const ctx = await buildContext(baseReq);
    expect(ctx.tools).toEqual([]);
  });

  it('quando Security autoriza tool, builder expõe', async () => {
    registerTool({ name: 'db.read', description: 'Read row', parameters: {} });
    setSecurityResolver({
      async resolve() {
        return { allowedScopes: ['public'], allowedTools: ['db.read'] };
      },
    });
    const ctx = await buildContext(baseReq);
    expect(ctx.tools.map((t) => t.name)).toEqual(['db.read']);
  });

  it('NUNCA vaza chunks fora dos scopes autorizados', async () => {
    const chunks: RagChunk[] = [
      { id: 'pub', scope: 'public', source: 's', content: 'open', score: 0.5 },
      { id: 'adm', scope: 'admin', source: 'logs', content: 'segredo', score: 0.9 },
    ];
    setRagSearcher(new InMemoryRagSearcher(chunks));
    const ctx = await buildContext(baseReq);
    expect(ctx.ragChunks.find((c) => c.id === 'adm')).toBeUndefined();
  });

  it('memory respeita escopo', async () => {
    const mem: MemoryEntry[] = [
      { id: '1', scope: 'user:u1', kind: 'fact', content: 'meu', createdAt: '2026-04-01' },
      { id: '2', scope: 'admin', kind: 'fact', content: 'admin', createdAt: '2026-04-02' },
    ];
    setMemoryStore(new InMemoryMemoryStore(mem));
    const ctx = await buildContext(baseReq);
    expect(ctx.memory.map((e) => e.id)).toEqual(['1']);
  });

  it('sem mensagens user, query default = ""', async () => {
    const ctx = await buildContext({ ...baseReq, messages: [] });
    expect(ctx.userPrompt).toBe('');
  });
});
