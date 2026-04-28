import 'server-only';

/**
 * AI Gateway — única porta pública de IA do sistema.
 *
 * Conforme `docs/AI/CAMADAS.md §1`:
 *   - Apps importam SOMENTE este módulo do `@/core/ai/layer/*`.
 *   - Recebe request → resolve provider via Router → chama Provider via Registry.
 *   - Não escolhe modelo, não busca RAG, não monta prompt.
 *
 * Migração: novos call sites usam `aiGateway.send()`. Code legado em
 * `src/core/ai/{ollama,groq,llm-guard}.ts` continua funcionando — será
 * portado fase a fase.
 */

import type { AIRequest, AIResponse, AIStreamChunk, ProviderRequest, AIAttempt } from './types';
import { decide, decideFor, fallbackChain, paramsForMode } from './router';
import { getProvider, hasProvider } from './registry';
import { bootstrapProviders } from './bootstrap';

bootstrapProviders();

/**
 * Resolve a cadeia ordenada de tentativas.
 * - Se `req.override` está setado: cadeia só com o override (debug intent explícito).
 * - Senão: primário + AI_FALLBACK_PROVIDERS (filtrado para providers registrados, sem duplicatas).
 */
function resolveChain(req: AIRequest): Array<{ provider: string; model: string }> {
  const primary = decide(req);
  if (req.override?.provider || req.override?.model) {
    return [primary];
  }
  const seen = new Set<string>([primary.provider]);
  const out: Array<{ provider: string; model: string }> = [primary];
  for (const fb of fallbackChain()) {
    if (seen.has(fb)) continue;
    if (!hasProvider(fb)) continue;
    seen.add(fb);
    out.push(decideFor(fb));
  }
  return out;
}

export const aiGateway = {
  /**
   * Chat não-streaming.
   * Retorna `{content, provider, model, tokens, latencyMs, attempts}`.
   *
   * Resiliência: se o primário falhar, tenta cada provider em
   * `AI_FALLBACK_PROVIDERS` em ordem. Se todos falharem, lança erro
   * agregado com `cause = { attempts }`.
   */
  async send(req: AIRequest): Promise<AIResponse> {
    const tTotal = Date.now();
    const chain = resolveChain(req);
    const modeParams = paramsForMode(req.mode);
    const attempts: AIAttempt[] = [];

    for (const target of chain) {
      const t0 = Date.now();
      try {
        const provider = getProvider(target.provider);
        const pReq: ProviderRequest = {
          model: target.model,
          messages: req.messages,
          temperature: req.params?.temperature ?? modeParams.temperature,
          maxTokens: req.params?.maxTokens ?? modeParams.maxTokens,
        };
        const out = await provider.chat(pReq);
        attempts.push({ provider: target.provider, model: out.model, ms: Date.now() - t0 });
        return {
          content: out.content,
          provider: target.provider,
          model: out.model,
          tokens: out.tokens,
          latencyMs: Date.now() - tTotal,
          attempts,
        };
      } catch (e) {
        attempts.push({
          provider: target.provider,
          model: target.model,
          ms: Date.now() - t0,
          error: (e as Error).message || String(e),
        });
      }
    }

    const summary = attempts
      .map((a) => `${a.provider}(${a.error || 'ok'})`)
      .join(' → ');
    const err = new Error(`[ai/gateway] all providers failed: ${summary}`);
    (err as any).attempts = attempts;
    throw err;
  },

  /**
   * Chat streaming. Cai em chunks `{delta, done}`.
   * Se o provider não implementa `chatStream`, simula a partir de `chat()`.
   */
  async *stream(req: AIRequest): AsyncIterable<AIStreamChunk> {
    const { provider: providerName, model } = decide(req);
    const provider = getProvider(providerName);
    const modeParams = paramsForMode(req.mode);

    const pReq: ProviderRequest = {
      model,
      messages: req.messages,
      temperature: req.params?.temperature ?? modeParams.temperature,
      maxTokens: req.params?.maxTokens ?? modeParams.maxTokens,
    };

    if (provider.chatStream) {
      yield* provider.chatStream(pReq);
      return;
    }
    // Fallback simulado.
    const r = await provider.chat(pReq);
    yield { delta: r.content, done: false };
    yield { delta: '', done: true };
  },

  /**
   * Health check de um provider específico (default: o primário).
   * Retorna `{ok, detail?}`.
   */
  async healthcheck(providerName?: string): Promise<{ ok: boolean; detail?: string }> {
    const target = providerName || decide({ app: '_health', mode: 'ask', messages: [] }).provider;
    return getProvider(target).healthcheck();
  },
};
