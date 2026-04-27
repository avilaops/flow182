import 'server-only';

/**
 * Low-level Ollama provider client.
 * DO NOT import directly from routes — use `@/lib/aiClient` instead.
 * Phase 04 abstracted all AI provider access behind `aiClient`.
 */

export const OLLAMA_BASE_URL =
  process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';

/**
 * API key opcional. Necessária ao usar Ollama Cloud (modelos `*-cloud`,
 * ex.: `gemma3:27b-cloud`). Para Ollama local, deixar vazio.
 */
export const OLLAMA_API_KEY = process.env.OLLAMA_API_KEY || '';

export const OLLAMA_PREFIX = 'ollama:';

/**
 * Único modelo permitido no projeto. Configurável via env `OLLAMA_MODEL`.
 * Padrão: `gemma3:4b` (modelo único, controlado, rodando 100% local).
 */
export const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'gemma3:4b';

/** ID canônico exposto para a UI/API (`ollama:<modelo>`). */
export const DEFAULT_MODEL_ID = `${OLLAMA_PREFIX}${OLLAMA_MODEL}`;

export function isOllamaModel(id: string): boolean {
  return typeof id === 'string' && id.startsWith(OLLAMA_PREFIX);
}

export function stripOllamaPrefix(id: string): string {
  return id.startsWith(OLLAMA_PREFIX) ? id.slice(OLLAMA_PREFIX.length) : id;
}

export async function listOllamaModels(): Promise<
  Array<{ id: string; object: 'model'; created: number; owned_by: string }>
> {
  try {
    const r = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      cache: 'no-store',
      headers: ollamaAuthHeaders(),
    });
    if (!r.ok) return [];
    const j: any = await r.json();
    if (!Array.isArray(j?.models)) return [];
    return j.models.map((m: any) => ({
      id: `${OLLAMA_PREFIX}${m.name}`,
      object: 'model' as const,
      created: m.modified_at ? Math.floor(new Date(m.modified_at).getTime() / 1000) : 0,
      owned_by: 'ollama',
    }));
  } catch {
    return [];
  }
}

function ollamaAuthHeaders(): Record<string, string> {
  return OLLAMA_API_KEY ? { Authorization: `Bearer ${OLLAMA_API_KEY}` } : {};
}

export interface OllamaChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function ollamaChatCompletion(opts: {
  model: string;
  messages: OllamaChatMessage[];
  temperature?: number;
  max_tokens?: number;
}): Promise<{ content: string; total_tokens: number | null }> {
  const realModel = stripOllamaPrefix(opts.model);
  const r = await fetch(`${OLLAMA_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...ollamaAuthHeaders(),
    },
    body: JSON.stringify({
      model: realModel,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.6,
      max_tokens: opts.max_tokens ?? 8000,
      stream: false,
    }),
    // cold start de modelos pequenos é ~1s; modelos cloud podem demorar mais
    signal: AbortSignal.timeout(120_000),
  });
  if (!r.ok) {
    const txt = await r.text().catch(() => '');
    throw new Error(`Ollama HTTP ${r.status}: ${txt.slice(0, 200)}`);
  }
  const j: any = await r.json();
  const content = j?.choices?.[0]?.message?.content || '';
  const usage = j?.usage || {};
  const sum = (usage.prompt_tokens ?? 0) + (usage.completion_tokens ?? 0);
  const total: number | null = usage.total_tokens ?? (sum > 0 ? sum : null);
  return { content, total_tokens: total };
}
