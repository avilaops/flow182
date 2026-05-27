-- 006_rag_documents.sql
-- Memória RAG persistente. Armazena snapshots de templates, blocos e regras
-- arquiteturais para que a IA recupere contexto baseado em dados reais
-- (não em alucinações). Embedding fica como BYTEA opcional para preparar
-- pgvector sem exigir a extensão hoje.

CREATE TABLE IF NOT EXISTS rag_documents (
  id          BIGSERIAL PRIMARY KEY,
  source      TEXT NOT NULL,                  -- 'template' | 'block' | 'rule' | 'doc'
  source_id   TEXT NOT NULL,                  -- id estável dentro do source
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  -- placeholder para futura migração para pgvector. Por enquanto guardamos
  -- o vetor serializado como bytes (ou NULL); quando pgvector entrar,
  -- ALTER COLUMN embedding TYPE vector(N) USING ...
  embedding   BYTEA,
  indexed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(source, source_id)
);

CREATE INDEX IF NOT EXISTS idx_rag_documents_source
  ON rag_documents(source);
