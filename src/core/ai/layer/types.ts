/**
 * AI Operating Layer — tipos canônicos.
 *
 * Conforme `docs/AI/ARQUITETURA.md` e `docs/AI/REGRAS.md`:
 *   - Apps falam só com o Gateway.
 *   - Router decide provider+modelo a partir de `{app, mode}`.
 *   - Provider é driver burro: traduz request normalizado → SDK nativo.
 *   - Provider NÃO conhece app, user, scope, RAG, MCP.
 */

export type AIMode = 'ask' | 'edit' | 'agent';

export type AIRole = 'system' | 'user' | 'assistant';

export interface AIMessage {
  role: AIRole;
  content: string;
}

/**
 * Identidade mínima da request — o que o Gateway recebe das apps.
 * NÃO carrega permissões nem scope (isso é Security/ContextBuilder).
 */
export interface AIRequest {
  /** Aplicação chamadora: `platform`, `flow182`, `instagram`, `internal`, etc. */
  app: string;
  /** ID do usuário (opaque). Provider não usa — só para logs e Router policy. */
  userId?: string;
  /** Modo do request — Router consome para escolher modelo. */
  mode: AIMode;
  /** Mensagens já compiladas pelo Context Builder (ou pelo caller direto, fase A). */
  messages: AIMessage[];
  /** Override opcional de provider/modelo. Use com parcimônia (testes, debug). */
  override?: {
    provider?: string;
    model?: string;
  };
  /** Parâmetros normalizados — Provider traduz para SDK específico. */
  params?: {
    temperature?: number;
    maxTokens?: number;
  };
}

export interface AIAttempt {
  provider: string;
  model: string;
  ms: number;
  /** Mensagem de erro quando a tentativa falhou. Ausente em sucesso. */
  error?: string;
}

export interface AIResponse {
  content: string;
  provider: string;
  model: string;
  tokens: number | null;
  latencyMs: number;
  /**
   * Cadeia de tentativas (útil para observabilidade quando há fallback).
   * Sempre presente: única tentativa em fluxo normal, múltiplas se houver fallback.
   */
  attempts: AIAttempt[];
}

export interface AIStreamChunk {
  /** Texto incremental. Pode ser vazio em chunks de controle. */
  delta: string;
  /** Sinaliza última mensagem do stream. */
  done: boolean;
}

/**
 * Request normalizado que chega no Provider.
 * O Router já resolveu provider+modelo; Provider só executa.
 */
export interface ProviderRequest {
  model: string;
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  /** Sinal opcional de aborto (timeout, cancelamento upstream). */
  signal?: AbortSignal;
}

export interface ProviderResponse {
  content: string;
  /** Tokens totais (prompt+completion) quando o backend reporta. */
  tokens: number | null;
  /** Modelo efetivamente usado (alguns providers normalizam). */
  model: string;
}

/**
 * Contrato de Provider — burro de propósito.
 * Não lê env de app, não filtra por scope, não busca RAG.
 */
export interface AIProvider {
  /** Identificador estável: `ollama`, `groq`, `openai`. */
  readonly name: string;
  /** Health-check rápido. Usado pelo Router para fallback automático (Fase 15). */
  healthcheck(): Promise<{ ok: boolean; detail?: string }>;
  /** Chat não-streaming. */
  chat(req: ProviderRequest): Promise<ProviderResponse>;
  /** Chat streaming (opcional). Default: simulado a partir de chat() pelo Gateway. */
  chatStream?(req: ProviderRequest): AsyncIterable<AIStreamChunk>;
}
