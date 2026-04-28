/**
 * Context Builder — Tipos canônicos.
 *
 * Companheiro de `docs/AI/CONTEXT_BUILDER.md`.
 *
 * Responsabilidade: dar nomes aos artefatos que o Builder produz,
 * sem decidir nada. O `BuiltContext` é o único objeto que sai daqui
 * e é o que o Provider verá. Tudo que não está aqui, o modelo ignora.
 */

import type { AIRequest } from '../layer/types';

/** Escopos de acesso que a Security calcula para cada request. */
export type Scope =
  | 'public'
  | `app:${string}`
  | `user:${string}`
  | 'admin';

/** Resolução de segurança: escopos + tools permitidas. */
export type SecurityResolution = {
  allowedScopes: Scope[];
  allowedTools: string[];
  /** Reason trail para auditoria. Não-PII. */
  reasons?: string[];
};

/** Chunk retornado pela busca RAG. */
export type RagChunk = {
  id: string;
  scope: Scope;
  source: string; // doc id, url, table:row, etc.
  content: string;
  score: number; // 0..1
};

/** Especificação de uma tool MCP exposta ao modelo. */
export type ToolSpec = {
  name: string;
  description: string;
  /** JSON Schema da entrada. */
  parameters: Record<string, unknown>;
  /** Escopos requeridos para listar a tool. */
  requiredScopes?: Scope[];
};

/** Entrada de memória contextual injetada no prompt. */
export type MemoryEntry = {
  id: string;
  scope: Scope;
  kind: 'fact' | 'preference' | 'recent';
  content: string;
  createdAt: string; // ISO
};

/** Pacote final entregue ao Provider. */
export type BuiltContext = {
  systemPrompt: string;
  userPrompt: string;
  ragChunks: RagChunk[];
  tools: ToolSpec[];
  memory: MemoryEntry[];
  meta: {
    app: AIRequest['app'];
    userId: AIRequest['userId'];
    mode: AIRequest['mode'];
    scopes: Scope[];
  };
};

/** Opções por request para o builder. */
export type BuildContextOptions = {
  /** Override topK do RAG (default depende do mode). */
  topK?: number;
  /** Texto da query usada para busca RAG. Default = última mensagem user. */
  query?: string;
};
