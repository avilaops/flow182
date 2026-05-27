import 'server-only';

// Lazy singleton — `stripe` is loaded only when first used so the codebase
// still builds when the dep isn't installed (CI without secrets).
let _client: any = null;

export function getStripe() {
  if (_client) return _client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Stripe = require('stripe');
  _client = new Stripe(key, {
    apiVersion: '2024-12-18.acacia',
    appInfo: { name: 'Flow 182', url: 'https://flow182.avilaops.com' },
    typescript: true,
  });
  return _client;
}

export function isStripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}
