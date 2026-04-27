import { NextResponse } from 'next/server';
import { getDefaultModelInfo, pingProvider } from '@/lib/aiClient';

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
  const online = await pingProvider();
  const info = getDefaultModelInfo();

  const data = [
    {
      id: info.id,
      object: 'model' as const,
      created: 0,
      owned_by: 'ollama',
      name: info.name,
      online,
    },
  ];

  return NextResponse.json({ object: 'list', data });
}
