import 'server-only';
import { query, queryOne } from '@/infra/db';
import { PLAN_CREDITS } from './plans';

export type UsageSnapshot = {
  plan: string;
  planStatus: string | null;
  creditsRemaining: number;
  creditsTotal: number;
  creditsUsed: number;
  percentUsed: number;
  nearLimit: boolean; // >= 80% used
  exhausted: boolean; // 0 left
  trialEndsAt: string | null;
  renewsAt: string | null;
  buildsLast30d: number;
};

export async function getUsageSnapshot(userId: number): Promise<UsageSnapshot | null> {
  const u = await queryOne<{
    plan: string;
    plan_status: string | null;
    credits: number;
    trial_ends_at: string | null;
    plan_renews_at: string | null;
  }>(
    `SELECT plan, plan_status, credits, trial_ends_at, plan_renews_at
       FROM users WHERE id=$1`,
    [userId]
  );
  if (!u) return null;
  const total = PLAN_CREDITS[u.plan] ?? 50;
  const remaining = Math.max(0, u.credits ?? 0);
  const used = Math.max(0, total - remaining);
  const percent = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const builds = await queryOne<{ c: number }>(
    `SELECT COUNT(*)::int AS c FROM analytics_events
      WHERE user_id=$1 AND name='build_completed'
        AND occurred_at > NOW() - INTERVAL '30 days'`,
    [userId]
  );
  return {
    plan: u.plan,
    planStatus: u.plan_status,
    creditsRemaining: remaining,
    creditsTotal: total,
    creditsUsed: used,
    percentUsed: percent,
    nearLimit: percent >= 80 && remaining > 0,
    exhausted: remaining <= 0,
    trialEndsAt: u.trial_ends_at,
    renewsAt: u.plan_renews_at,
    buildsLast30d: builds?.c ?? 0,
  };
}
