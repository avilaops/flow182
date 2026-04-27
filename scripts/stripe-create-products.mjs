// scripts/stripe-create-products.mjs
// Creates Flow 182 Pro and Business products+prices in Stripe (idempotent).
// Reads STRIPE_SECRET_KEY from .env. Outputs price IDs to add to .env.
//
// Usage:
//   node scripts/stripe-create-products.mjs
//
// Recommended: use a sk_test_ key first, validate full checkout flow, then
// re-run with sk_live_ to provision the same SKUs in production.
import { readFileSync } from 'fs';

const env = readFileSync('.env', 'utf8');
const key = env.match(/^STRIPE_SECRET_KEY=(\S+)$/m)?.[1];
if (!key || (!key.startsWith('sk_') && !key.startsWith('rk_'))) {
  console.error('Invalid or missing STRIPE_SECRET_KEY in .env');
  process.exit(1);
}
console.log(
  'Using key prefix:',
  key.slice(0, 12),
  key.startsWith('sk_test_') ? '(TEST mode ✓)' : '(LIVE mode ⚠️)'
);

const Stripe = (await import('stripe')).default;
const stripe = new Stripe(key, { apiVersion: '2024-12-18.acacia' });

async function ensureProduct({ name, planId, priceCents, description, features }) {
  // Resolve identity by metadata.app+plan first, then by name (legacy).
  let product;
  try {
    const search = await stripe.products.search({
      query: `metadata['app']:'flow182' AND metadata['plan']:'${planId}' AND active:'true'`,
      limit: 1,
    });
    product = search.data[0];
  } catch {
    /* search index may be cold; fall through */
  }
  if (!product) {
    const list = await stripe.products.list({ active: true, limit: 100 });
    product =
      list.data.find(
        (p) => p.metadata?.app === 'flow182' && p.metadata?.plan === planId
      ) || list.data.find((p) => p.name === name);
  }

  if (!product) {
    product = await stripe.products.create({
      name,
      description,
      metadata: {
        app: 'flow182',
        plan: planId,
        features: features.join(' | '),
      },
    });
    console.log('  created product:', product.id);
  } else {
    if (
      product.metadata?.app !== 'flow182' ||
      product.metadata?.plan !== planId
    ) {
      await stripe.products.update(product.id, {
        metadata: {
          ...product.metadata,
          app: 'flow182',
          plan: planId,
          features: features.join(' | '),
        },
      });
    }
    console.log('  reuse product:  ', product.id);
  }

  const prices = await stripe.prices.list({
    product: product.id,
    active: true,
    limit: 100,
  });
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
      lookup_key: `flow182_${planId}_monthly_brl`,
      metadata: { app: 'flow182', plan: planId },
    });
    console.log('  created price:  ', price.id);
  } else {
    console.log('  reuse price:    ', price.id);
  }
  return { productId: product.id, priceId: price.id };
}

console.log('\n=== Flow 182 Pro (R$ 29/mês) ===');
const pro = await ensureProduct({
  name: 'Flow 182 Pro',
  planId: 'pro',
  priceCents: 2900,
  description:
    'Plano Pro do Flow 182 — 1000 mensagens IA/mês, projetos ilimitados, anexos, integrações (Stripe, Supabase, GitHub), domínio próprio e suporte prioritário.',
  features: [
    '1000 mensagens IA / mês',
    'Projetos ilimitados',
    'Anexar arquivos & imagens',
    'Temas personalizados',
    'Integrações (Stripe, Supabase, GitHub)',
    'Domínio próprio',
    'Suporte prioritário',
  ],
});

console.log('\n=== Flow 182 Business (R$ 99/mês) ===');
const biz = await ensureProduct({
  name: 'Flow 182 Business',
  planId: 'business',
  priceCents: 9900,
  description:
    'Plano Business do Flow 182 — 5000 mensagens IA/mês, workspaces de equipe, SSO + auditoria, SLA 99.9% e onboarding dedicado.',
  features: [
    '5000 mensagens IA / mês',
    'Tudo do Pro',
    'Workspaces de equipe',
    'SSO + auditoria',
    'SLA 99.9%',
    'Onboarding dedicado',
  ],
});

console.log('\n────────────────────────────────────────');
console.log('Add these to .env (and /opt/flow182/shared/.env in prod):');
console.log('STRIPE_PRICE_PRO=' + pro.priceId);
console.log('STRIPE_PRICE_BUSINESS=' + biz.priceId);
console.log('────────────────────────────────────────');
