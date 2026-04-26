import { NextResponse } from 'next/server';
import { groq } from '@/lib/groq';
import { listOllamaModels } from '@/lib/ollama';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [groqRes, ollamaModels] = await Promise.all([
      groq.models.list().catch(() => ({ data: [] as any[] })),
      listOllamaModels(),
    ]);
    const groqList = ((groqRes as any)?.data || []).filter((m: any) => {
      const id = String(m?.id || '');
      // Remove modelos de áudio, embeddings, guard e modelos com termos pendentes
      if (/whisper|tts|playai|guard|orpheus|embed|moderation/i.test(id)) return false;
      return true;
    });
    const data = [
      ...groqList,
      ...ollamaModels,
    ];
    return NextResponse.json({ object: 'list', data });
  } catch (e: any) {
    console.error('[api/models]', e);
    return NextResponse.json({ error: 'failed to fetch models' }, { status: 500 });
  }
}
