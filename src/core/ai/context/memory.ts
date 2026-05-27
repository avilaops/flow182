/**
 * Memory (stub) — entradas de memória contextual relevantes.
 *
 * Skeleton para Fase B2. Fase 02 (RAG/memória inteligente) substitui por
 * store real (Postgres + embeddings). Contrato: `recent(userId, { scopes })`
 * devolve top-N entradas filtradas pelos escopos permitidos.
 */

import type { MemoryEntry, Scope } from './types';

export interface MemoryStore {
  recent(userId: string | undefined, opts: { scopes: Scope[]; limit?: number }): Promise<MemoryEntry[]>;
}

export class NoopMemoryStore implements MemoryStore {
  async recent(): Promise<MemoryEntry[]> {
    return [];
  }
}

export class InMemoryMemoryStore implements MemoryStore {
  constructor(private readonly entries: MemoryEntry[] = []) {}

  async recent(
    _userId: string | undefined,
    opts: { scopes: Scope[]; limit?: number },
  ): Promise<MemoryEntry[]> {
    const allowed = new Set(opts.scopes);
    return this.entries
      .filter((e) => allowed.has(e.scope))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, opts.limit ?? 10);
  }
}

let active: MemoryStore = new NoopMemoryStore();

export function setMemoryStore(s: MemoryStore): void {
  active = s;
}

export function _resetMemoryStore(): void {
  active = new NoopMemoryStore();
}

export function memoryRecent(
  userId: string | undefined,
  opts: { scopes: Scope[]; limit?: number },
): Promise<MemoryEntry[]> {
  return active.recent(userId, opts);
}
