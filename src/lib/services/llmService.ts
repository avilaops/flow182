import 'server-only';
import {
  ollamaChatCompletion,
  OLLAMA_MODEL,
  DEFAULT_MODEL_ID,
  type OllamaChatMessage,
} from '@/lib/ollama';
import { logLlmCall, type LlmLogEntry } from '@/lib/llm-log';
import { guardOutput, type GuardFlag } from '@/lib/llm-guard';
import { UpstreamError } from '@/lib/errors';

/**
 * llmService.ts — Phase 03 (Services Layer)
 *
 * Encapsula a chamada ao modelo (Ollama) + o guard de saída + o log do
 * llm_logs em uma única função. Routes que precisam de fluxos especiais
 * (cobrança de créditos, persistência de mensagens, save HTML) ainda
 * orquestram esses passos, mas a chamada de IA em si passa por aqui.
 *
 * Política: ÚNICO modelo permitido (`OLLAMA_MODEL`). Qualquer `model`
 * vindo do cliente é ignorado (decidido na Phase 01 / projeto Gemma 4).
 */

export const MODEL_ID = DEFAULT_MODEL_ID;
export const MODEL_NAME = OLLAMA_MODEL;

export type LlmCallResult = {
  reply: string;
  tokens: number | null;
  flags: GuardFlag[];
};

/**
 * Chama o modelo com guard-de-saída aplicado e devolve o reply já
 * sanitizado + flags + tokens. Lança `UpstreamError(503)` quando o Ollama
 * está indisponível — chamadores devem catch e devolver mensagem amigável
 * (ex.: "Modelo indisponível, tente em instantes").
 */
export async function runChatCompletion(opts: {
  messages: OllamaChatMessage[];
  temperature?: number;
  maxTokens?: number;
}): Promise<LlmCallResult> {
  let raw: { content: string; total_tokens: number | null };
  try {
    raw = await ollamaChatCompletion({
      model: OLLAMA_MODEL,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.6,
      max_tokens: opts.maxTokens ?? 4000,
    });
  } catch (err: any) {
    throw new UpstreamError(
      `ollama_unavailable: ${String(err?.message || err)}`,
      503,
    );
  }
  const safe = guardOutput(raw.content);
  return {
    reply: safe.text,
    tokens: raw.total_tokens,
    flags: Array.from(safe.flags),
  };
}

/**
 * Wrapper sobre `logLlmCall` (best-effort, não joga). Deixa o callsite
 * mais legível e centraliza eventual mudança futura de schema.
 */
export async function logCall(entry: LlmLogEntry): Promise<void> {
  await logLlmCall(entry);
}
