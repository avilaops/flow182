// scripts/stripe-create-products.mjs
// Creates AVX Pro and AVX Business products+prices in Stripe (idempotent).
// Reads STRIPE_SECRET_KEY from .env. Outputs price IDs to add to .env.
import { readFileSync } from 'fs';

const env = readFileSync('.env', 'utf8');
const key = env.match(/^STRIPE_SECRET_KEY=(\S+)$/m)?.[1];
if (!key || !key.startsWith('sk_') && !key.startsWith('rk_')) {
  console.error('Invalid or missing STRIPE_SECRET_KEY in .env');
  process.exit(1);
}
console.log('Using key prefix:', key.slice(0, 12), key.startsWith('sk_test_') ? '(TEST mode ✓)' : '(LIVE mode ⚠️)');

const Stripe = (await import('stripe')).default;
const stripe = new Stripe(key, { apiVersion: '2024-12-18.acacia' });

async function ensureProduct(name, priceCents, description) {
  // Search by name
  let product;
  try {
    const search = await stripe.products.search({ query: `name:"${name}" AND active:"true"`, limit: 1 });
    product = search.data[0];
  } catch {
    // search may need indexing time; fall through to list
  }
  if (!product) {
    const list = await stripe.products.list({ active: true, limit: 100 });
    product = list.data.find((p) => p.name === name);
  }
  if (!product) {
    product = await stripe.products.create({
      name,
      description,
      metadata: { app: 'avx', plan: name.toLowerCase().replace('avx ', '') },
    });
    console.log('  created product:', product.id);
  } else {
    console.log('  reuse product:  ', product.id);
  }

  const prices = await stripe.prices.list({ product: product.id, active: true, limit: 100 });
  let price = prices.data.find(
    (p) =>
      p.unit_amount === priceCents &&
      p.recurring?.interval === 'month' &&
      p.currency === 'brl'
  );
  if (!price) {
    price = await stripe.prices.create({
      product: product.id,
      currency: 'brl',
      unit_amount: priceCents,
      recurring: { interval: 'month' },
      nickname: `${name} mensal`,
    });
    console.log('  created price:  ', price.id);
  } else {
    console.log('  reuse price:    ', price.id);
  }
  return { productId: product.id, priceId: price.id };
}

console.log('\n=== AVX Pro (R$ 49/mês) ===');
const pro = await ensureProduct(
  'AVX Pro',
  4900,
  'Plano Pro — apps ilimitados, AI premium, deploy autom\u00e1tico'
);

console.log('\n=== AVX Business (R$ 199/mês) ===');
const biz = await ensureProduct(
  'AVX Business',
  19900,
  'Plano Business — equipes, SSO, suporte priorit\u00e1rio'
);

console.log('\n────────────────────────────────────────');
console.log('Add these to .env (and /opt/flow182/shared/.env in prod):');
console.log('STRIPE_PRICE_PRO=' + pro.priceId);
console.log('STRIPE_PRICE_BUSINESS=' + biz.priceId);
console.log('────────────────────────────────────────');
