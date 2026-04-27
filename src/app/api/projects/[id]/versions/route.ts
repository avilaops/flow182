import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { listProjectVersions } from '@/lib/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function parseId(s: string): number | null {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });

  const versions = await listProjectVersions(user.id, id);
  if (versions === null) return NextResponse.json({ error: 'not found' }, { status: 404 });

  return NextResponse.json({ versions });
}
