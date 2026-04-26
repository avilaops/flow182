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
    const data = [
      ...((groqRes as any)?.data || []),
      ...ollamaModels,
    ];
    return NextResponse.json({ object: 'list', data });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'failed to fetch models' }, { status: 500 });
  }
}
