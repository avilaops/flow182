import 'server-only';
import { query, queryOne } from '@/infra/db';
import { getStripe } from './stripe';
import { priceIdForPlan } from './plans';

async function ensureCustomer(
  userId: number,
  email: string,
  name?: string | null
): Promise<string> {
  const u = await queryOne<{ stripe_customer_id: string | null }>(
    'SELECT stripe_customer_id FROM users WHERE id=$1',
    [userId]
  );
  if (u?.stripe_customer_id) return u.stripe_customer_id;
  const stripe = getStripe();
  const c = await stripe.customers.create({
    email,
    name: name || undefined,
    metadata: { user_id: String(userId) },
  });
  await query('UPDATE users SET stripe_customer_id=$1 WHERE id=$2', [c.id, userId]);
  return c.id as string;
}

export async function createCheckoutSession(opts: {
  userId: number;
  email: string;
  name?: string | null;
  plan: string;
}): Promise<string> {
  const price = priceIdForPlan(opts.plan);
  if (!price) throw new Error('plan_not_purchasable');

  const stripe = getStripe();
  const customer = await ensureCustomer(opts.userId, opts.email, opts.name);
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3182').replace(/\/+$/, '');

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer,
    line_items: [{ price, quantity: 1 }],
    subscription_data: {
      trial_period_days: 7,
      metadata: { user_id: String(opts.userId), plan: opts.plan },
    },
    success_url: `${appUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/pricing?canceled=1`,
    allow_promotion_codes: true,
    billing_address_collection: 'auto',
    locale: 'pt-BR',
    client_reference_id: String(opts.userId),
  });

  if (!session.url) throw new Error('no_session_url');
  return session.url as string;
}

export async function createPortalSession(userId: number): Promise<string> {
  const u = await queryOne<{ stripe_customer_id: string | null }>(
    'SELECT stripe_customer_id FROM users WHERE id=$1',
    [userId]
  );
  if (!u?.stripe_customer_id) throw new Error('no_customer');
  const stripe = getStripe();
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3182').replace(/\/+$/, '');
  const portal = await stripe.billingPortal.sessions.create({
    customer: u.stripe_customer_id,
    return_url: `${appUrl}/settings`,
  });
  return portal.url as string;
}
