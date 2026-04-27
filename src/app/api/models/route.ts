import { NextResponse } from 'next/server';
import { DEFAULT_MODEL_ID, OLLAMA_API_KEY, OLLAMA_BASE_URL, OLLAMA_MODEL } from '@/core/ai/ollama';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Fonte da verdade de modelos disponíveis.
 *
 * Política: o sistema usa **exclusivamente** um único modelo Gemma servido
 * via Ollama local. Multi-provider (Groq, HF, OpenAI etc.) está desativado
 * no fluxo principal para reduzir variabilidade, garantir privacidade e
 * facilitar testes/benchmark de LLM.
 *
 * Para reintroduzir multi-modelo no futuro, fazer via feature flag
 * (ex: `MULTI_MODEL=1`) e expandir o array `data` aqui.
 */
export async function GET() {
  let online = false;
  try {
    const r = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
      headers: OLLAMA_API_KEY ? { Authorization: `Bearer ${OLLAMA_API_KEY}` } : {},
    });
    online = r.ok;
  } catch {
    online = false;
  }

  const data = [
    {
      id: DEFAULT_MODEL_ID,
      object: 'model' as const,
      created: 0,
      owned_by: 'ollama',
      name: OLLAMA_MODEL,
      online,
    },
  ];

  return NextResponse.json({ object: 'list', data });
}
