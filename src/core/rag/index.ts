/**
 * RAG (Retrieval-Augmented Generation) — memória estruturada da plataforma.
 *
 * Responsabilidade: dado um prompt do usuário, buscar contexto relevante
 * (templates, blocos, snippets de projetos anteriores, docs) e devolver
 * trechos curtos para o orchestrator injetar no system prompt.
 *
 * Hoje opera em modo "lexical": busca por similaridade textual simples
 * (ILIKE / trigram) sobre `templates` + `blocks` em memória + project_files.
 * Quando vector search estiver disponível (pgvector), trocar `searchLexical`
 * por `searchSemantic` em `embeddings.ts` sem mudar este contrato.
 */

import { searchLexical } from './search';

export type RagDoc = {
  id: string;
  source: 'template' | 'block' | 'project_file' | 'rule' | 'doc';
  title: string;
  excerpt: string;
  score: number;
};

export interface RagQuery {
  /** Texto do usuário (último turno). */
  text: string;
  /** Filtra por tipo de fonte. */
  sources?: RagDoc['source'][];
  /** Limite de resultados (default 5). */
  topK?: number;
  /** Escopo opcional: usuário/projeto. */
  userId?: number | null;
  projectId?: number | null;
}

export async function retrieve(q: RagQuery): Promise<RagDoc[]> {
  const topK = q.topK ?? 5;
  const docs = await searchLexical(q.text, {
    sources: q.sources,
    limit: topK,
    userId: q.userId ?? null,
    projectId: q.projectId ?? null,
  });
  return docs.slice(0, topK);
}

/**
 * Formata um conjunto de docs como bloco de contexto para system prompt.
 * Retorna null se não há nada relevante (evita poluir o prompt).
 */
export function renderRagContext(docs: RagDoc[]): string | null {
  if (!docs.length) return null;
  const parts = docs.map(
    (d, i) => `[${i + 1}] (${d.source}) ${d.title}\n${d.excerpt.trim()}`
  );
  return `CONTEXTO RECUPERADO (use como referência, não copie literalmente):\n\n${parts.join('\n\n')}`;
}
