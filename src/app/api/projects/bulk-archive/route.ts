import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { setManyProjectsArchived } from '@/modules/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BULK = 50;

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  let body: any = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const archived = typeof body?.archived === 'boolean' ? body.archived : true;
  const rawIds = Array.isArray(body?.ids) ? body.ids : null;
  if (!rawIds || rawIds.length === 0) {
    return NextResponse.json({ error: 'ids required' }, { status: 400 });
  }
  if (rawIds.length > MAX_BULK) {
    return NextResponse.json(
      { error: `max ${MAX_BULK} ids per request` },
      { status: 400 },
    );
  }
  const ids: number[] = [];
  for (const v of rawIds) {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0 || !Number.isInteger(n)) {
      return NextResponse.json({ error: 'bad id in list' }, { status: 400 });
    }
    ids.push(n);
  }

  const count = await setManyProjectsArchived(user.id, ids, archived);
  return NextResponse.json({ count, archived });
}
