/**
 * AI Provider - Interface abstrata para qualquer provedor de LLM
 * 
 * Permite adicionar novos modelos/providers sem alterar código existente.
 * Basta implementar esta interface e registrar no router.
 */

export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AICompletionOptions {
  model: string;
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  stop?: string[];
  stream?: boolean;
}

export interface AICompletionResult {
  content: string;
  totalTokens: number | null;
  model: string;
  provider: string;
  finishReason?: 'stop' | 'length' | 'error';
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  metadata?: Record<string, any>;
}

export interface AIModelInfo {
  id: string;
  name: string;
  provider: string;
  contextWindow: number;
  maxTokens?: number;
  maxOutputTokens?: number;
  pricing?: {
    input?: number;  // por 1M tokens
    output?: number; // por 1M tokens
    inputPerMillion?: number; // alias
    outputPerMillion?: number; // alias
  };
  features?: string[];
}

/**
 * Interface que todo provider deve implementar
 */
export interface AIProvider {
  /** Nome do provider (ex: 'ollama', 'groq', 'openai') */
  readonly name: string;

  /** Prefixo usado nos IDs de modelo (ex: 'ollama:', 'groq:') */
  readonly prefix: string;

  /** Verifica se este provider suporta o modelo */
  supportsModel(modelId: string): boolean;

  /** Lista modelos disponíveis */
  listModels(): Promise<AIModelInfo[]>;

  /** Executa completion (não-streaming) */
  complete(options: AICompletionOptions): Promise<AICompletionResult>;

  /** Executa completion streaming (retorna ReadableStream) */
  stream?(options: AICompletionOptions): Promise<ReadableStream<Uint8Array>>;

  /** Health check do provider */
  healthCheck?(): Promise<boolean>;
}

/**
 * Erro customizado para problemas de AI Provider
 */
export class AIProviderError extends Error {
  constructor(
    message: string,
    public provider: string,
    public code?: string,
    public statusCode?: number,
  ) {
    super(message);
    this.name = 'AIProviderError';
  }
}
