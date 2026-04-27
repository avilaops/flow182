import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock @/infra/db ANTES de importar searchLexical (que depende dele).
vi.mock('@/infra/db', () => ({
  query: vi.fn(async () => []),
  queryOne: vi.fn(async () => null),
}));

const { searchLexical } = await import('./search');

describe('searchLexical', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retorna [] sem texto', async () => {
    const r = await searchLexical('', {
      limit: 5,
      userId: null,
      projectId: null,
      sources: ['template', 'block'],
    });
    expect(r).toEqual([]);
  });

  it('encontra templates e blocos por substring conhecida', async () => {
    const r = await searchLexical('dashboard', {
      limit: 10,
      userId: null,
      projectId: null,
      sources: ['template', 'block'],
    });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((d) => d.source === 'template' || d.source === 'block')).toBe(true);
  });

  it('não quebra se rag_documents lança (tabela ausente)', async () => {
    const dbMod = await import('@/infra/db');
    (dbMod.query as unknown as ReturnType<typeof vi.fn>).mockImplementation(
      async (sql: string) => {
        if (sql.includes('rag_documents')) throw new Error('relation does not exist');
        return [];
      }
    );
    const r = await searchLexical('navbar', {
      limit: 5,
      userId: null,
      projectId: null,
      sources: ['rule'],
    });
    expect(Array.isArray(r)).toBe(true);
  });
});
