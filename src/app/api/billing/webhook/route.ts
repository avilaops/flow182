import { NextRequest, NextResponse } from 'next/server';
import { getStripe } from '@/modules/billing/stripe';
import { handleStripeEvent } from '@/modules/billing/webhook';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const sig = req.headers.get('stripe-signature');
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) {
    return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  }

  const body = await req.text();
  let event: any;
  try {
    event = getStripe().webhooks.constructEvent(body, sig, secret);
  } catch (e: any) {
    console.error('[stripe webhook] bad signature', e?.message || e);
    return NextResponse.json({ error: 'bad_signature' }, { status: 400 });
  }

  try {
    await handleStripeEvent(event);
    return NextResponse.json({ received: true });
  } catch (e: any) {
    console.error('[stripe webhook] handler error', e?.message || e);
    return NextResponse.json({ error: 'handler_error' }, { status: 500 });
  }
}
