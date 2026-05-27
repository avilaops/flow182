import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { retrieve } from '@/core/rag';
import type { RagDoc } from '@/core/rag';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VALID_SOURCES: RagDoc['source'][] = [
  'template',
  'block',
  'project_file',
  'rule',
  'doc',
];

function parseSources(raw: string | null): RagDoc['source'][] | undefined {
  if (!raw) return undefined;
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean) as RagDoc['source'][];
  const filtered = parts.filter((s) => VALID_SOURCES.includes(s));
  return filtered.length ? filtered : undefined;
}

/**
 * GET /api/rag/search?q=...&topK=5&sources=template,block&projectId=12
 *
 * Busca contexto na memória RAG (templates, blocos, regras, project_files).
 * Requer sessão.
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const url = new URL(req.url);
  const text = (url.searchParams.get('q') ?? '').trim();
  if (!text) {
    return NextResponse.json({ error: 'q is required' }, { status: 400 });
  }

  const topKRaw = Number(url.searchParams.get('topK'));
  const topK =
    Number.isFinite(topKRaw) && topKRaw > 0 && topKRaw <= 25 ? topKRaw : 5;

  const projectIdRaw = Number(url.searchParams.get('projectId'));
  const projectId =
    Number.isFinite(projectIdRaw) && projectIdRaw > 0 ? projectIdRaw : null;

  const sources = parseSources(url.searchParams.get('sources'));

  const docs = await retrieve({
    text,
    topK,
    sources,
    userId: user.id,
    projectId,
  });
  return NextResponse.json({ docs });
}
