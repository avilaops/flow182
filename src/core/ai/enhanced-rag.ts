/**
 * Enhanced RAG - Simplified Version
 * 
 * NOTA: Vector embeddings desabilitados temporariamente.
 * Usando apenas busca lexical do @/core/rag.
 * TODO: Implementar quando LangChain exports forem corrigidos.
 */

import { retrieve as retrieveLexical, type RagQuery } from '@/core/rag';

// ============================================================================
// SEMANTIC SEARCH (Fallback to Lexical)
// ============================================================================

/**
 * Busca semântica (PLACEHOLDER - usando lexical)
 */
async function retrieveSemantic(
  query: string,
  options: {
    projectId: number;
    k?: number;
    threshold?: number;
  }
): Promise<Array<{ content: string; metadata: any; score: number }>> {
  console.log('[RAG] Semantic search temporariamente desabilitado - usando lexical');
  
  const results = await retrieveLexical({
    text: query,  // Corrigido: text em vez de query
    projectId: options.projectId,
    topK: options.k || 5,  // Corrigido: topK em vez de limit
  });
  
  return results.map(r => ({
    content: r.excerpt || r.title || '',  // Corrigido: RagDoc tem excerpt, não content
    metadata: { id: r.id, source: r.source, title: r.title, score: r.score },
    score: r.score,
  }));
}

/**
 * Busca híbrida: combina semântico + lexical
 */
async function retrieveHybrid(
  query: string,
  options: {
    projectId: number;
    k?: number;
    semanticWeight?: number;
  }
): Promise<Array<{ content: string; metadata: any; score: number }>> {
  // Por enquanto só retorna lexical
  return retrieveSemantic(query, options);
}

/**
 * Busca inteligente com fallback automático
 */
async function retrieveEnhanced(
  query: string,
  options: {
    projectId: number;
    k?: number;
    mode?: 'semantic' | 'hybrid' | 'lexical';
  }
): Promise<Array<{ content: string; metadata: any; score: number }>> {
  const mode = options.mode || 'hybrid';
  
  console.log('[RAG] retrieveEnhanced chamado, mode:', mode, 'query:', query?.substring(0, 50));
  
  try {
    if (mode === 'semantic' || mode === 'hybrid') {
      const result = await retrieveHybrid(query, options);
      console.log('[RAG] retrieveHybrid retornou', result.length, 'itens');
      return result;
    }
    
    // Fallback para lexical
    const result = await retrieveSemantic(query, options);
    console.log('[RAG] retrieveSemantic retornou', result.length, 'itens');
    return result;
  } catch (error) {
    console.error('[RAG] Enhanced search failed:', error);
    const result = await retrieveSemantic(query, options);
    console.log('[RAG] Fallback retornou', result.length, 'itens');
    return result;
  }
}

// ============================================================================
// INDEXING (Placeholder)
// ============================================================================

export interface DocumentToIndex {
  content: string;
  metadata: {
    projectId: number;
    fileId?: number;
    filePath?: string;
    type?: string;
  };
}

/**
 * Adiciona documentos ao vector store (PLACEHOLDER)
 */
async function indexDocuments(documents: DocumentToIndex[]): Promise<void> {
  console.log(`[RAG] Index de ${documents.length} docs - funcionalidade desabilitada`);
  // TODO: Implementar quando vector store funcionar
}

/**
 * Indexa arquivos de um projeto (PLACEHOLDER)
 */
async function indexProjectFiles(
  projectId: number,
  filePaths: string[]
): Promise<void> {
  console.log(`[RAG] Index de ${filePaths.length} arquivos - funcionalidade desabilitada`);
  // TODO: Implementar quando vector store funcionar
}

/**
 * Limpa vector store (PLACEHOLDER)
 */
async function clearVectorStore(): Promise<void> {
  console.log('[RAG] Clear vector store - nada a fazer (desabilitado)');
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
  retrieveSemantic,
  retrieveHybrid,
  retrieveEnhanced,
  indexDocuments,
  indexProjectFiles,
  clearVectorStore
};

export type { DocumentToIndex };
