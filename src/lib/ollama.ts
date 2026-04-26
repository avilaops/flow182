import 'server-only';

export const OLLAMA_BASE_URL =
  process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';

export const OLLAMA_PREFIX = 'ollama:';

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
    const r = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { cache: 'no-store' });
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
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: realModel,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.6,
      max_tokens: opts.max_tokens ?? 8000,
      stream: false,
    }),
    // gemma2:2b cold start ~1s; allow up to 2 min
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
