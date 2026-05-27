import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { duplicateProject } from '@/modules/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function parseId(s: string): number | null {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const cloned = await duplicateProject(user.id, id);
  if (!cloned) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ project: cloned });
}
