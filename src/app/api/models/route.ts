import { NextResponse } from 'next/server';
import { OLLAMA_BASE_URL, OLLAMA_API_KEY } from '@/core/ai/ollama';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Fonte da verdade de modelos disponíveis.
 *
 * Retorna modelos de múltiplos providers:
 * - Ollama (local): modelos disponíveis no servidor Ollama
 * - Groq (cloud): modelos Groq se API key configurada
 * - DeepSeek (cloud): modelos DeepSeek se API key configurada
 */
export async function GET() {
  const data: Array<{
    id: string;
    object: 'model';
    created: number;
    owned_by: string;
    name: string;
    online: boolean;
  }> = [];

  // Ollama local models
  let ollamaOnline = false;
  try {
    const r = await fetch(${OLLAMA_BASE_URL}/api/tags, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
      headers: OLLAMA_API_KEY ? { Authorization: Bearer  } : {},
    });
    if (r.ok) {
      ollamaOnline = true;
      const j: any = await r.json();
      if (Array.isArray(j?.models)) {
        for (const m of j.models) {
          data.push({
            id: ollama:,
            object: 'model',
            created: m.modified_at ? Math.floor(new Date(m.modified_at).getTime() / 1000) : 0,
            owned_by: 'ollama',
            name: m.name,
            online: true,
          });
        }
      }
    }
  } catch {
    ollamaOnline = false;
  }

  // Groq models (if API key configured)
  if (process.env.GROQ_API_KEY) {
    const groqModels = [
      'llama-3.1-8b-instant',
      'llama-3.3-70b-versatile',
      'mixtral-8x7b-32768',
    ];
    for (const m of groqModels) {
      data.push({
        id: groq:,
        object: 'model',
        created: 0,
        owned_by: 'groq',
        name: m,
        online: true,
      });
    }
  }

  // DeepSeek models (if API key configured)
  if (process.env.DEEPSEEK_API_KEY) {
    const deepseekModels = [
      'deepseek-chat',
      'deepseek-coder',
    ];
    for (const m of deepseekModels) {
      data.push({
        id: deepseek:,
        object: 'model',
        created: 0,
        owned_by: 'deepseek',
        name: m,
        online: true,
      });
    }
  }

  return NextResponse.json({ object: 'list', data });
}
