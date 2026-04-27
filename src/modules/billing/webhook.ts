import 'server-only';
import { query, queryOne } from '@/infra/db';
import { planFromPriceId, PLAN_CREDITS } from './plans';
import { getStripe } from './stripe';
import { trackEvent } from '@/modules/analytics';

/**
 * Idempotent Stripe event handler.
 * Inserts into billing_events first; if event_id already present, returns early.
 */
export async function handleStripeEvent(event: any): Promise<void> {
  const ins = await query<{ event_id: string }>(
    `INSERT INTO billing_events(event_id, type, payload)
     VALUES ($1, $2, $3)
     ON CONFLICT (event_id) DO NOTHING
     RETURNING event_id`,
    [event.id, event.type, event]
  );
  if (ins.length === 0) return; // already processed

  const obj = event.data?.object || {};
  const customerId: string | null =
    typeof obj.customer === 'string' ? obj.customer : obj.customer?.id || null;
  if (!customerId) return;

  const user = await queryOne<{ id: number }>(
    'SELECT id FROM users WHERE stripe_customer_id=$1',
    [customerId]
  );
  if (!user) return;

  const setUserOnEvent = () =>
    query('UPDATE billing_events SET user_id=$1 WHERE event_id=$2', [user.id, event.id]);

  switch (event.type) {
    case 'checkout.session.completed':
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      let subscription: any =
        event.type === 'checkout.session.completed' ? null : obj;

      if (!subscription && obj.subscription) {
        const stripe = getStripe();
        subscription = await stripe.subscriptions.retrieve(obj.subscription);
      }
      if (!subscription) return;

      const priceId = subscription.items?.data?.[0]?.price?.id as string | undefined;
      const plan = planFromPriceId(priceId);
      if (!plan) return;

      const status = subscription.status as string;
      const renews = subscription.current_period_end
        ? new Date(subscription.current_period_end * 1000)
        : null;
      const trialEnds = subscription.trial_end
        ? new Date(subscription.trial_end * 1000)
        : null;
      const credits = PLAN_CREDITS[plan] ?? 50;

      await query(
        `UPDATE users
            SET plan=$1,
                plan_status=$2,
                plan_renews_at=$3,
                trial_ends_at=$4,
                stripe_subscription_id=$5,
                credits=GREATEST(credits, $6),
                updated_at=NOW()
          WHERE id=$7`,
        [plan, status, renews, trialEnds, subscription.id, credits, user.id]
      );
      await setUserOnEvent();
      trackEvent('plan_upgraded', {
        userId: user.id,
        props: { plan, status, trial: !!trialEnds, eventType: event.type },
      });
      break;
    }

    case 'customer.subscription.deleted': {
      await query(
        `UPDATE users
            SET plan='free',
                plan_status='canceled',
                stripe_subscription_id=NULL,
                plan_renews_at=NULL,
                trial_ends_at=NULL,
                credits=GREATEST(credits, 50),
                updated_at=NOW()
          WHERE id=$1`,
        [user.id]
      );
      await setUserOnEvent();
      trackEvent('plan_canceled', { userId: user.id });
      break;
    }

    case 'invoice.payment_failed': {
      await query(
        `UPDATE users SET plan_status='past_due', updated_at=NOW() WHERE id=$1`,
        [user.id]
      );
      await setUserOnEvent();
      trackEvent('payment_failed', { userId: user.id });
      break;
    }

    case 'invoice.paid': {
      // Renewal — nothing to change other than touch
      await setUserOnEvent();
      break;
    }
  }
}
