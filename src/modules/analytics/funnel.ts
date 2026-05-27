import 'server-only';
import { query, queryOne } from '@/infra/db';

export type FunnelMetrics = {
  rangeDays: number;
  signups: number;
  signinsUnique: number;
  buildsStarted: number;
  buildsCompleted: number;
  buildsFailed: number;
  buildsRateLimited: number;
  buildSuccessRate: number; // 0..1
  activatedUsers: number; // users who completed >= 1 build in window
  creditsLow: number;
  creditsExhausted: number;
  checkoutsStarted: number;
  plansUpgraded: number;
  plansCanceled: number;
  paymentsFailed: number;
  byEvent: Array<{ name: string; count: number }>;
  daily: Array<{ day: string; signups: number; builds: number }>;
  topSlowBuilds: Array<{ user_id: number; latency_ms: number; occurred_at: string }>;
  cohortsByPlan: Array<{ plan: string; users: number }>;
};

export async function getFunnelMetrics(rangeDays = 30): Promise<FunnelMetrics> {
  const params = [rangeDays];

  const counts = await query<{ name: string; count: number }>(
    `SELECT name, COUNT(*)::int AS count
       FROM analytics_events
      WHERE occurred_at > NOW() - ($1::int || ' days')::interval
      GROUP BY name`,
    params
  );
  const byName = (n: string) => counts.find((c) => c.name === n)?.count ?? 0;

  const signinsUniqueRow = await queryOne<{ c: number }>(
    `SELECT COUNT(DISTINCT user_id)::int AS c
       FROM analytics_events
      WHERE name IN ('signin','signin_github')
        AND occurred_at > NOW() - ($1::int || ' days')::interval`,
    params
  );

  const activatedRow = await queryOne<{ c: number }>(
    `SELECT COUNT(DISTINCT user_id)::int AS c
       FROM analytics_events
      WHERE name = 'build_completed'
        AND occurred_at > NOW() - ($1::int || ' days')::interval`,
    params
  );

  const daily = await query<{ day: string; signups: number; builds: number }>(
    `SELECT to_char(date_trunc('day', occurred_at), 'YYYY-MM-DD') AS day,
            SUM(CASE WHEN name IN ('signup','signup_github') THEN 1 ELSE 0 END)::int AS signups,
            SUM(CASE WHEN name = 'build_completed' THEN 1 ELSE 0 END)::int AS builds
       FROM analytics_events
      WHERE occurred_at > NOW() - ($1::int || ' days')::interval
      GROUP BY 1
      ORDER BY 1 ASC`,
    params
  );

  const topSlowBuilds = await query<{ user_id: number; latency_ms: number; occurred_at: string }>(
    `SELECT user_id,
            COALESCE((props->>'latencyMs')::int, 0) AS latency_ms,
            occurred_at
       FROM analytics_events
      WHERE name = 'build_completed'
        AND occurred_at > NOW() - ($1::int || ' days')::interval
        AND props ? 'latencyMs'
      ORDER BY (props->>'latencyMs')::int DESC NULLS LAST
      LIMIT 10`,
    params
  );

  const cohortsByPlan = await query<{ plan: string; users: number }>(
    `SELECT plan, COUNT(*)::int AS users
       FROM users
      GROUP BY plan
      ORDER BY users DESC`,
    []
  );

  const buildsStarted = byName('build_started');
  const buildsCompleted = byName('build_completed');
  const buildsFailed = byName('build_failed');
  const totalEnd = buildsCompleted + buildsFailed;

  return {
    rangeDays,
    signups: byName('signup') + byName('signup_github'),
    signinsUnique: signinsUniqueRow?.c ?? 0,
    buildsStarted,
    buildsCompleted,
    buildsFailed,
    buildsRateLimited: byName('build_rate_limited'),
    buildSuccessRate: totalEnd > 0 ? buildsCompleted / totalEnd : 0,
    activatedUsers: activatedRow?.c ?? 0,
    creditsLow: byName('credits_low'),
    creditsExhausted: byName('credits_exhausted'),
    checkoutsStarted: byName('checkout_started'),
    plansUpgraded: byName('plan_upgraded'),
    plansCanceled: byName('plan_canceled'),
    paymentsFailed: byName('payment_failed'),
    byEvent: counts.sort((a, b) => b.count - a.count),
    daily,
    topSlowBuilds,
    cohortsByPlan,
  };
}
