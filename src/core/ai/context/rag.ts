/**
 * RAG (stub) — busca vetorial sobre documentos respeitando escopo.
 *
 * Skeleton para Fase B2. Substituído por embeddings reais em Fase 11.
 * Contrato: `search(query, { scopes, topK })` retorna chunks **já filtrados**
 * pelos escopos permitidos. NUNCA vaza chunk fora do escopo.
 */

import type { RagChunk, Scope } from './types';

export interface RagSearcher {
  search(query: string, opts: { scopes: Scope[]; topK: number }): Promise<RagChunk[]>;
}

/** Stub: retorna lista vazia. Mantém o pipeline funcional. */
export class NoopRagSearcher implements RagSearcher {
  async search(): Promise<RagChunk[]> {
    return [];
  }
}

/**
 * Searcher in-memory para testes e desenvolvimento local.
 * Aplica filtro de escopo + ranking simples por substring match.
 */
export class InMemoryRagSearcher implements RagSearcher {
  constructor(private readonly chunks: RagChunk[] = []) {}

  async search(
    query: string,
    opts: { scopes: Scope[]; topK: number },
  ): Promise<RagChunk[]> {
    const allowed = new Set(opts.scopes);
    const q = query.toLowerCase().trim();
    const scored = this.chunks
      .filter((c) => allowed.has(c.scope))
      .map((c) => {
        const hits = q ? (c.content.toLowerCase().match(new RegExp(escapeRegExp(q), 'g')) || []).length : 0;
        // Mantém score base + boost por hits (substring match deve subir o ranking).
        const score = hits > 0 ? Math.min(1, c.score + 0.5 + hits * 0.05) : c.score;
        return { c, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.max(0, opts.topK))
      .map(({ c, score }) => ({ ...c, score }));
    return scored;
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

let active: RagSearcher = new NoopRagSearcher();

export function setRagSearcher(s: RagSearcher): void {
  active = s;
}

export function _resetRagSearcher(): void {
  active = new NoopRagSearcher();
}

export function ragSearch(
  query: string,
  opts: { scopes: Scope[]; topK: number },
): Promise<RagChunk[]> {
  return active.search(query, opts);
}
