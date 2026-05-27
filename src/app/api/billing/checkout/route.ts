import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { createCheckoutSession } from '@/modules/billing';
import { trackEvent } from '@/modules/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(req: NextRequest) {
  const user = await getSessionUser();
  const planRaw = (req.nextUrl.searchParams.get('plan') || 'pro').toLowerCase();

  if (!user) {
    // Funnel: send anonymous user through signup, preserve plan + auto-resume checkout
    return NextResponse.redirect(
      new URL(`/signup?plan=${encodeURIComponent(planRaw)}&checkout=1`, req.url)
    );
  }

  if (!['pro', 'business'].includes(planRaw)) {
    return NextResponse.redirect(new URL('/pricing', req.url));
  }

  try {
    const url = await createCheckoutSession({
      userId: user.id,
      email: user.email,
      name: (user as any).name ?? null,
      plan: planRaw,
    });
    trackEvent('checkout_started', { userId: user.id, props: { plan: planRaw } });
    return NextResponse.redirect(url, { status: 303 });
  } catch (e: any) {
    console.error('[billing/checkout]', e?.message || e);
    return NextResponse.redirect(
      new URL('/pricing?error=checkout_failed', req.url)
    );
  }
}

export const GET = handle;
export const POST = handle;
