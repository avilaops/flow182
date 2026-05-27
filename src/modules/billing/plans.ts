import 'server-only';

export const PLAN_CREDITS: Record<string, number> = {
  free: 50,
  pro: 1000,
  business: 5000,
};

export function priceIdForPlan(plan: string): string | null {
  if (plan === 'pro') return process.env.STRIPE_PRICE_PRO || null;
  if (plan === 'business') return process.env.STRIPE_PRICE_BUSINESS || null;
  return null;
}

export function planFromPriceId(priceId: string | null | undefined): string | null {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_PRO) return 'pro';
  if (priceId === process.env.STRIPE_PRICE_BUSINESS) return 'business';
  return null;
}
