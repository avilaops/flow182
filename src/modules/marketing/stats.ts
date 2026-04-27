import 'server-only';
import { queryOne } from '@/infra/db';

export type PublicStats = {
  builders: number;
  apps: number;
  publicApps: number;
};

/**
 * Real public counters used on the landing page social-proof section.
 * Cheap COUNT(*) queries — fine to call on every render (page is force-dynamic
 * is unnecessary; Next will revalidate via fetch cache or per-request).
 */
export async function getPublicStats(): Promise<PublicStats> {
  try {
    const [u, p, pp] = await Promise.all([
      queryOne<{ count: number }>(`SELECT COUNT(*)::int AS count FROM users`),
      queryOne<{ count: number }>(`SELECT COUNT(*)::int AS count FROM projects`),
      queryOne<{ count: number }>(
        `SELECT COUNT(*)::int AS count FROM projects WHERE is_public = true`,
      ),
    ]);
    return {
      builders: Number(u?.count || 0),
      apps: Number(p?.count || 0),
      publicApps: Number(pp?.count || 0),
    };
  } catch {
    return { builders: 0, apps: 0, publicApps: 0 };
  }
}
