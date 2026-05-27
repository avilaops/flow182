import { NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { getUsageSnapshot } from '@/modules/billing/usage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const snap = await getUsageSnapshot(user.id);
  if (!snap) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json(snap);
}
