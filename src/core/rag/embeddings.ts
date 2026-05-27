/**
 * Embeddings — stub para futura busca semântica via pgvector.
 *
 * Hoje a RAG opera em modo lexical (search.ts). Quando o ambiente tiver
 * pgvector + provider de embeddings disponível, implementar `embed()` e
 * `searchSemantic()` aqui sem alterar o contrato `RagDoc` em `index.ts`.
 */

export async function embed(_text: string): Promise<number[]> {
  throw new Error('semantic embeddings not implemented yet (use searchLexical)');
}

export async function searchSemantic(
  _text: string,
  _opts: { limit: number; userId: number | null; projectId: number | null }
): Promise<never[]> {
  throw new Error('semantic search not implemented yet (use searchLexical)');
}
