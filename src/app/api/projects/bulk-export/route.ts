import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { getManyProjectsExport } from '@/modules/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BULK = 50;

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const rawIds =
    body && typeof body === 'object' && Array.isArray((body as { ids?: unknown }).ids)
      ? ((body as { ids: unknown[] }).ids)
      : null;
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

  const bundle = await getManyProjectsExport(user.id, ids);
  const json = JSON.stringify(bundle, null, 2);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return new NextResponse(json, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="flow182-bundle-${stamp}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
