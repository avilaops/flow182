import 'server-only';
import { query } from '@/infra/db';

/**
 * Fire-and-forget funnel tracking. Never throws, never blocks the request.
 * Use canonical event names so dashboards stay consistent:
 *   - signup, signin, signin_github, signup_github
 *   - build_started, build_completed, build_failed, build_rate_limited
 *   - credits_low, credits_exhausted
 *   - checkout_started, checkout_succeeded, plan_upgraded, plan_canceled
 *   - trial_ended, trial_started
 *   - portal_opened
 */
export function trackEvent(
  name: string,
  opts: { userId?: number | null; props?: Record<string, unknown> } = {}
): void {
  const { userId = null, props = {} } = opts;
  // Fire-and-forget. Never block.
  void query(
    `INSERT INTO analytics_events (user_id, name, props) VALUES ($1, $2, $3)`,
    [userId, name, props]
  ).catch((e) => {
    // Don't crash on analytics failures.
    console.warn('[analytics] track failed', name, e?.message || e);
  });
}

export type FunnelEvent = {
  name: string;
  count: number;
};

/** Counts of each event in the last `days` days. */
export async function getFunnelCounts(days = 30): Promise<FunnelEvent[]> {
  const rows = await query<FunnelEvent>(
    `SELECT name, COUNT(*)::int AS count
       FROM analytics_events
      WHERE occurred_at > NOW() - ($1::int || ' days')::interval
      GROUP BY name
      ORDER BY count DESC`,
    [days]
  );
  return rows;
}
