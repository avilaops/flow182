import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { getProject, listFiles } from '@/modules/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function parseId(idStr: string): number | null {
  const n = Number(idStr);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * GET /api/projects/:id/files
 * Lista os arquivos da árvore (project_files) do projeto. Apenas dono.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });

  const project = await getProject(user.id, id);
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const files = await listFiles(id);
  return NextResponse.json({ files });
}
