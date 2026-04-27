import { NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { indexBuiltins } from '@/core/rag/indexer';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * POST /api/rag/reindex
 *
 * Reindexa templates + blocos + regras arquiteturais em `rag_documents`.
 * Idempotente (UPSERT por (source, source_id)). Requer sessão.
 */
export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const stats = await indexBuiltins();
    return NextResponse.json({ ok: true, stats });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'reindex failed';
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
