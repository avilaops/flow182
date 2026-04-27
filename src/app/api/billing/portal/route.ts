import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { createPortalSession } from '@/modules/billing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(_req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  try {
    const url = await createPortalSession(user.id);
    return NextResponse.json({ url });
  } catch (e: any) {
    if (e?.message === 'no_customer') {
      return NextResponse.json({ error: 'no_active_subscription' }, { status: 400 });
    }
    console.error('[billing/portal]', e?.message || e);
    return NextResponse.json({ error: 'portal_failed' }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;
