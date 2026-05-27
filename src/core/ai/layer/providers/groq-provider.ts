import 'server-only';
import Groq from 'groq-sdk';

import type { AIProvider, ProviderRequest, ProviderResponse, AIStreamChunk } from '../types';

const GROQ_API_KEY = process.env.GROQ_API_KEY || '';

let _client: Groq | null = null;
function client(): Groq {
  if (!_client) {
    _client = new Groq({ apiKey: GROQ_API_KEY || 'placeholder' });
  }
  return _client;
}

/**
 * GroqProvider — driver burro para Groq Cloud.
 *
 * Mesmo contrato do OllamaProvider: traduz `ProviderRequest` → SDK Groq e devolve normalizado.
 * Não conhece app, user, scope.
 */
export const groqProvider: AIProvider = {
  name: 'groq',

  async healthcheck() {
    if (!GROQ_API_KEY) {
      return { ok: false, detail: 'GROQ_API_KEY not set' };
    }
    try {
      // SDK não tem ping dedicado; chamada mínima como liveness.
      const r = await client().chat.completions.create({
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 1,
      });
      return { ok: !!r };
    } catch (e) {
      return { ok: false, detail: (e as Error).message || 'sdk error' };
    }
  },

  async chat(req: ProviderRequest): Promise<ProviderResponse> {
    const r = await client().chat.completions.create({
      model: req.model,
      messages: req.messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: req.temperature ?? 0.6,
      max_tokens: req.maxTokens ?? 8000,
      stream: false,
    });
    const content = r?.choices?.[0]?.message?.content || '';
    const tokens = r?.usage?.total_tokens ?? null;
    return { content, tokens, model: req.model };
  },

  async *chatStream(req: ProviderRequest): AsyncIterable<AIStreamChunk> {
    const stream = await client().chat.completions.create({
      model: req.model,
      messages: req.messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: req.temperature ?? 0.6,
      max_tokens: req.maxTokens ?? 8000,
      stream: true,
    });
    for await (const chunk of stream as any) {
      const delta: string = chunk?.choices?.[0]?.delta?.content ?? '';
      if (delta) yield { delta, done: false };
    }
    yield { delta: '', done: true };
  },
};
