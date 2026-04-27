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
 *   - share_view (props: { projectId, slug })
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

/**
 * Returns view counts for a list of projectIds in the last `days` days.
 * Counts come from `share_view` events where props->>'projectId' matches.
 * Always returns a Map keyed by projectId; missing ids = 0 views.
 */
export async function getViewCountsForProjects(
  projectIds: number[],
  days = 30
): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  if (!projectIds.length) return out;
  const rows = await query<{ pid: number; c: number }>(
    `SELECT (props->>'projectId')::int AS pid, COUNT(*)::int AS c
       FROM analytics_events
      WHERE name = 'share_view'
        AND occurred_at > NOW() - ($2::int || ' days')::interval
        AND (props->>'projectId')::int = ANY($1::int[])
      GROUP BY pid`,
    [projectIds, days]
  );
  for (const r of rows) out.set(r.pid, r.c);
  return out;
}

export type TopApp = {
  id: number;
  slug: string;
  name: string;
  is_public: boolean;
  archived_at: string | null;
  owner_email: string;
  owner_name: string | null;
  views: number;
};

/**
 * Top public apps by 'share_view' count in the last `days` days.
 * Cross-tenant — for admin use only. Caller must gate with isAdmin().
 */
export async function getTopAppsByViews(days = 30, limit = 20): Promise<TopApp[]> {
  return query<TopApp>(
    `SELECT p.id, p.slug, p.name, p.is_public, p.archived_at,
            u.email AS owner_email, u.name AS owner_name,
            COUNT(*)::int AS views
       FROM analytics_events e
       JOIN projects p ON p.id = (e.props->>'projectId')::int
       JOIN users u ON u.id = p.user_id
      WHERE e.name = 'share_view'
        AND e.occurred_at > NOW() - ($1::int || ' days')::interval
      GROUP BY p.id, u.email, u.name
      ORDER BY views DESC
      LIMIT $2`,
    [days, limit]
  );
}
