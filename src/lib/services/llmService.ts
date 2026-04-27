import 'server-only';
import { aiClient, type ChatMessage } from '@/lib/aiClient';
import { OLLAMA_MODEL, DEFAULT_MODEL_ID } from '@/lib/ollama';
import { logLlmCall, type LlmLogEntry } from '@/lib/llm-log';
import { guardInput, type GuardFlag } from '@/lib/llm-guard';
import { UpstreamError } from '@/lib/errors';

/**
 * llmService.ts — Phase 03 (Services Layer) + Phase 04 (AI Client)
 *
 * Camada de serviço que orquestra: input-guard (validação de mensagens
 * vindas do cliente) → aiClient.runLLM (provider abstraído) → log do
 * `llm_logs`. Routes NUNCA falam com `@/lib/ollama` / `@/lib/groq` /
 * `@/lib/llm-guard` diretamente.
 *
 * Política: ÚNICO modelo permitido (`OLLAMA_MODEL`). Qualquer `model`
 * vindo do cliente é ignorado. Se a env `AI_CLIENT_DRIVER` apontar para
 * `mock` ou `platform`, o singleton `aiClient` muda — esta camada não
 * precisa saber.
 */

export const MODEL_ID = DEFAULT_MODEL_ID;
export const MODEL_NAME = OLLAMA_MODEL;

// Re-export do guard de input para uso em routes (assim routes não
// importam `@/lib/llm-guard` diretamente).
export { guardInput };
export type { GuardFlag };

export type LlmCallResult = {
  reply: string;
  tokens: number | null;
  /** Compat com Phase 03 — flags de guarda. Hoje vazio (guard de saída
   * é aplicado dentro do driver e não retorna flags publicamente). */
  flags: GuardFlag[];
};

/**
 * Chama o LLM via `aiClient` e devolve o reply (já com guard-de-saída
 * aplicado dentro do driver) + tokens. Lança `UpstreamError(503)` quando
 * o provider está indisponível — chamadores devem tratar e devolver
 * mensagem amigável.
 */
export async function runChatCompletion(opts: {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}): Promise<LlmCallResult> {
  try {
    const out = await aiClient.runLLM({
      messages: opts.messages,
      temperature: opts.temperature ?? 0.6,
      maxTokens: opts.maxTokens ?? 4000,
    });
    return {
      reply: out.content,
      tokens: out.tokens ?? null,
      flags: [],
    };
  } catch (err: any) {
    throw new UpstreamError(
      `ai_client_unavailable: ${String(err?.message || err)}`,
      503,
    );
  }
}

/**
 * Wrapper sobre `logLlmCall` (best-effort, não joga). Deixa o callsite
 * mais legível e centraliza eventual mudança futura de schema.
 */
export async function logCall(entry: LlmLogEntry): Promise<void> {
  await logLlmCall(entry);
}
