import 'server-only';

import type { AIProvider, ProviderRequest, ProviderResponse, AIStreamChunk } from '../types';

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const OLLAMA_API_KEY = process.env.OLLAMA_API_KEY || '';

function authHeaders(): Record<string, string> {
  return OLLAMA_API_KEY ? { Authorization: `Bearer ${OLLAMA_API_KEY}` } : {};
}

function stripPrefix(model: string): string {
  return model.startsWith('ollama:') ? model.slice('ollama:'.length) : model;
}

/**
 * OllamaProvider — driver burro para Ollama Desktop / Ollama Cloud.
 *
 * Conforme `docs/AI/CAMADAS.md §5`:
 *   - Não conhece app, user, scope.
 *   - Não escolhe modelo.
 *   - Só traduz `ProviderRequest` → HTTP `/v1/chat/completions`.
 */
export const ollamaProvider: AIProvider = {
  name: 'ollama',

  async healthcheck() {
    try {
      const r = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
        cache: 'no-store',
        headers: authHeaders(),
        signal: AbortSignal.timeout(3_000),
      });
      if (!r.ok) {
        return { ok: false, detail: `HTTP ${r.status}` };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, detail: (e as Error).message || 'fetch failed' };
    }
  },

  async chat(req: ProviderRequest): Promise<ProviderResponse> {
    const model = stripPrefix(req.model);
    const r = await fetch(`${OLLAMA_BASE_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        model,
        messages: req.messages,
        temperature: req.temperature ?? 0.6,
        max_tokens: req.maxTokens ?? 8000,
        stream: false,
      }),
      signal: req.signal ?? AbortSignal.timeout(120_000),
    });
    if (!r.ok) {
      const txt = await r.text().catch(() => '');
      throw new Error(`[ollama] HTTP ${r.status}: ${txt.slice(0, 200)}`);
    }
    const j: any = await r.json();
    const content = j?.choices?.[0]?.message?.content || '';
    const usage = j?.usage || {};
    const sum = (usage.prompt_tokens ?? 0) + (usage.completion_tokens ?? 0);
    const tokens: number | null = usage.total_tokens ?? (sum > 0 ? sum : null);
    return { content, tokens, model };
  },

  async *chatStream(req: ProviderRequest): AsyncIterable<AIStreamChunk> {
    const model = stripPrefix(req.model);
    const r = await fetch(`${OLLAMA_BASE_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({
        model,
        messages: req.messages,
        temperature: req.temperature ?? 0.6,
        max_tokens: req.maxTokens ?? 8000,
        stream: true,
      }),
      signal: req.signal ?? AbortSignal.timeout(120_000),
    });
    if (!r.ok || !r.body) {
      const txt = r.body ? await r.text().catch(() => '') : '';
      throw new Error(`[ollama] stream HTTP ${r.status}: ${txt.slice(0, 200)}`);
    }
    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      // SSE-style: cada linha começa com "data: ..."
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === '[DONE]') {
          yield { delta: '', done: true };
          return;
        }
        try {
          const j: any = JSON.parse(payload);
          const delta = j?.choices?.[0]?.delta?.content ?? '';
          if (delta) yield { delta, done: false };
        } catch {
          // ignora linhas não-JSON
        }
      }
    }
    yield { delta: '', done: true };
  },
};
