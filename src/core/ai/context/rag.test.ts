import { describe, it, expect, beforeEach } from 'vitest';

import {
  ragSearch,
  setRagSearcher,
  _resetRagSearcher,
  InMemoryRagSearcher,
  NoopRagSearcher,
} from './rag';
import type { RagChunk } from './types';

const chunks: RagChunk[] = [
  { id: 'a', scope: 'public', source: 'docs/a.md', content: 'tudo sobre billing e Stripe', score: 0.5 },
  { id: 'b', scope: 'app:flow182', source: 'docs/b.md', content: 'fase 13 credit system', score: 0.5 },
  { id: 'c', scope: 'admin', source: 'logs', content: 'logs sensíveis admin only', score: 0.9 },
  { id: 'd', scope: 'public', source: 'docs/d.md', content: 'roadmap geral', score: 0.3 },
];

describe('context/rag', () => {
  beforeEach(() => _resetRagSearcher());

  it('Noop default retorna []', async () => {
    const r = await ragSearch('billing', { scopes: ['public'], topK: 5 });
    expect(r).toEqual([]);
  });

  it('InMemory filtra por escopo', async () => {
    setRagSearcher(new InMemoryRagSearcher(chunks));
    const r = await ragSearch('logs', { scopes: ['public'], topK: 10 });
    expect(r.find((c) => c.id === 'c')).toBeUndefined();
  });

  it('InMemory respeita topK', async () => {
    setRagSearcher(new InMemoryRagSearcher(chunks));
    const r = await ragSearch('', { scopes: ['public', 'app:flow182', 'admin'], topK: 2 });
    expect(r).toHaveLength(2);
  });

  it('InMemory ranqueia por hits de substring', async () => {
    setRagSearcher(new InMemoryRagSearcher(chunks));
    const r = await ragSearch('billing', { scopes: ['public', 'app:flow182'], topK: 5 });
    expect(r[0].id).toBe('a');
  });

  it('topK<=0 retorna []', async () => {
    setRagSearcher(new InMemoryRagSearcher(chunks));
    const r = await ragSearch('billing', { scopes: ['public'], topK: 0 });
    expect(r).toEqual([]);
  });

  it('NoopRagSearcher é instanciável', async () => {
    const s = new NoopRagSearcher();
    expect(await s.search()).toEqual([]);
  });
});
