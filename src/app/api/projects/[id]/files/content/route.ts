import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { getProject } from '@/modules/projects';
import { queryOne } from '@/infra/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function parseId(s: string) {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * GET /api/projects/:id/files/content?path=<projectFilePath>
 * Devolve `{ content, language }`. Apenas dono.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const project = await getProject(user.id, id);
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const path = new URL(req.url).searchParams.get('path');
  if (!path) return NextResponse.json({ error: 'path required' }, { status: 400 });

  const row = await queryOne<{ content: string; language: string | null }>(
    `SELECT content, language FROM project_files WHERE project_id = $1 AND path = $2`,
    [id, path]
  );
  if (!row) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json(row);
}
