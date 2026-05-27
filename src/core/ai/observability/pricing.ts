/**
 * Pricing — tabela estática de custo por modelo e estimador de tokens.
 *
 * Modelos locais (ollama) custam 0. Modelos de cloud têm preço por 1M tokens
 * (input+output combinado para simplicidade — single rate).
 *
 * Fontes (abr/2026):
 * - Groq: llama-3.1-8b-instant ~$0.05/M (input), $0.08/M (output) — usamos $0.06 médio.
 * - OpenAI: gpt-4o-mini $0.15/M input, $0.60/M output — $0.30 médio.
 *
 * Para precisão real teríamos prompt/completion separados. Como nem todo
 * provider devolve essa quebra, usamos a aproximação combinada.
 */

export type ModelPrice = {
  /** USD por 1.000 tokens. */
  usdPer1k: number;
};

const PRICING: Record<string, ModelPrice> = {
  // Local (free)
  'gemma4:31b-cloud': { usdPer1k: 0 },
  'nomic-embed-text': { usdPer1k: 0 },
  // Groq
  'llama-3.1-8b-instant': { usdPer1k: 0.00006 },
  'llama-3.1-70b-versatile': { usdPer1k: 0.0006 },
  // OpenAI
  'gpt-4o-mini': { usdPer1k: 0.0003 },
  'gpt-4o': { usdPer1k: 0.005 },
};

const PROVIDER_DEFAULT: Record<string, ModelPrice> = {
  ollama: { usdPer1k: 0 },
  groq: { usdPer1k: 0.0001 },
  openai: { usdPer1k: 0.001 },
};

/** Custo estimado em USD para `tokens` no `(provider, model)`. */
export function costFor(
  provider: string | undefined,
  model: string | undefined,
  tokens: number | null | undefined,
): number {
  if (!tokens || tokens <= 0) return 0;
  const m = model ? PRICING[model] : undefined;
  const p = provider ? PROVIDER_DEFAULT[provider] : undefined;
  const rate = m?.usdPer1k ?? p?.usdPer1k ?? 0;
  return Math.round(((tokens / 1000) * rate) * 1_000_000) / 1_000_000;
}

/**
 * Estimativa grosseira: ~4 chars/token (válido para inglês/português em LLMs
 * tokenizadores BPE típicos). Usado quando o provider não devolve `usage`.
 */
export function estimateTokens(text: string | undefined | null): number {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/** Para tests: lista exposta como readonly. */
export function _knownModels(): string[] {
  return Object.keys(PRICING);
}
