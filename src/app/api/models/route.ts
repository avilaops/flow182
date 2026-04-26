import { NextResponse } from 'next/server';
import { groq } from '@/lib/groq';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const models = await groq.models.list();
    return NextResponse.json(models);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || 'failed to fetch models' }, { status: 500 });
  }
}
