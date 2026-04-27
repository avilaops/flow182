/**
 * Platform contract — interfaces estáveis que o Flow 182 usa para falar com IA.
 *
 * Esta é a fronteira entre Flow 182 (produto) e Platform (infra de IA).
 * Hoje a implementação chama Ollama/Groq direto (backend "direct"). Amanhã,
 * quando a Platform real existir como serviço HTTP, basta trocar o backend
 * — o produto não muda.
 *
 * Princípio: Flow 182 NÃO deve conhecer modelos, providers, RAG, MCP.
 * Flow 182 conhece apenas estes 3 verbos: complete(), embed(), runTool().
 */

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface CompleteOptions {
  /** Lista de mensagens da conversa (system + turns). */
  messages: ChatMessage[];
  /** Temperatura (0..2). Default: 0.6. */
  temperature?: number;
  /** Limite de tokens da resposta. Default: 8000. */
  maxTokens?: number;
  /**
   * Hint de capability — quem decide o modelo é a Platform.
   * - 'fast'    → respostas rápidas, baixo custo (chat genérico)
   * - 'quality' → respostas longas/precisas (geração de código, planning)
   * - 'cheap'  → otimizar custo
   * Default: 'fast'.
   */
  capability?: 'fast' | 'quality' | 'cheap';
  /** Tag opcional para tracing/billing (ex.: 'builder.iterate'). */
  task?: string;
}

export interface CompleteResult {
  content: string;
  /** Total de tokens (prompt + completion) quando o backend reporta. */
  totalTokens: number | null;
  /** Identificador do modelo escolhido pela Platform (string opaca). */
  modelUsed: string;
}

export interface EmbedOptions {
  texts: string[];
  task?: string;
}

export interface EmbedResult {
  /** Vetores na mesma ordem de `texts`. Dimensão depende da Platform. */
  vectors: number[][];
  modelUsed: string;
}

export interface ToolCallOptions {
  tool: string;
  args: Record<string, unknown>;
  task?: string;
}

export interface ToolCallResult {
  ok: boolean;
  output?: unknown;
  error?: string;
}

/**
 * Cliente da Platform.
 *
 * Implementações:
 * - DirectBackend (atual): chama Ollama/Groq direto. embed/runTool stubs.
 * - HttpBackend (futuro): chama Platform via HTTP. Habilitado via FLOW182_PLATFORM_URL.
 */
export interface PlatformClient {
  /** Geração de texto / chat completion. */
  complete(opts: CompleteOptions): Promise<CompleteResult>;

  /** Vetorização. Stub no backend direct (será implementado pela Platform). */
  embed(opts: EmbedOptions): Promise<EmbedResult>;

  /** Execução de ferramenta MCP. Stub no backend direct. */
  runTool(opts: ToolCallOptions): Promise<ToolCallResult>;
}

/** Erro padronizado para casos não-implementados (embed/runTool no direct). */
export class PlatformNotImplementedError extends Error {
  readonly capability: string;
  constructor(capability: string) {
    super(
      `Platform capability '${capability}' is not available in the direct backend. ` +
        `Set FLOW182_PLATFORM_URL to use the full Platform.`,
    );
    this.name = 'PlatformNotImplementedError';
    this.capability = capability;
  }
}
