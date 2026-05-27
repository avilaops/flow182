import { describe, it, expect, beforeEach } from 'vitest';

import {
  memoryRecent,
  setMemoryStore,
  _resetMemoryStore,
  InMemoryMemoryStore,
  NoopMemoryStore,
} from './memory';
import type { MemoryEntry } from './types';

const entries: MemoryEntry[] = [
  { id: '1', scope: 'user:u1', kind: 'preference', content: 'prefere PT-BR', createdAt: '2026-04-01T00:00:00Z' },
  { id: '2', scope: 'user:u1', kind: 'fact', content: 'usa stack Next.js', createdAt: '2026-04-20T00:00:00Z' },
  { id: '3', scope: 'admin', kind: 'recent', content: 'rotation de chaves pendente', createdAt: '2026-04-25T00:00:00Z' },
];

describe('context/memory', () => {
  beforeEach(() => _resetMemoryStore());

  it('Noop default retorna []', async () => {
    const r = await memoryRecent('u1', { scopes: ['user:u1'] });
    expect(r).toEqual([]);
  });

  it('InMemory filtra por escopo', async () => {
    setMemoryStore(new InMemoryMemoryStore(entries));
    const r = await memoryRecent('u1', { scopes: ['user:u1'] });
    expect(r.map((e) => e.id).sort()).toEqual(['1', '2']);
  });

  it('InMemory ordena por createdAt desc', async () => {
    setMemoryStore(new InMemoryMemoryStore(entries));
    const r = await memoryRecent('u1', { scopes: ['user:u1', 'admin'] });
    expect(r[0].id).toBe('3');
  });

  it('InMemory respeita limit', async () => {
    setMemoryStore(new InMemoryMemoryStore(entries));
    const r = await memoryRecent('u1', { scopes: ['user:u1', 'admin'], limit: 1 });
    expect(r).toHaveLength(1);
  });

  it('NoopMemoryStore é instanciável', async () => {
    const s = new NoopMemoryStore();
    expect(await s.recent()).toEqual([]);
  });
});
