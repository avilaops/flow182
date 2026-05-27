import 'server-only';
import { query, queryOne } from '@/infra/db';

export type PublicStats = {
  builders: number;
  apps: number;
  publicApps: number;
};

export type ShowcaseItem = {
  slug: string;
  name: string;
  description: string | null;
  /** ISO string */
  updatedAt: string;
  /** Author display name (first name only, falls back to "builder"). */
  authorName: string;
};

/**
 * Real public counters used on the landing page social-proof section.
 * Cheap COUNT(*) queries — fine to call on every render.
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

/**
 * Recent public projects to drive the landing showcase honestly.
 * Excludes archived projects. Only returns projects that have a published HTML
 * (i.e. there is at least one row in project_files with path='index.html')
 * so the share link actually renders something.
 */
export async function getRecentPublicProjects(limit = 6): Promise<ShowcaseItem[]> {
  try {
    const rows = await query<{
      slug: string;
      name: string;
      description: string | null;
      updated_at: string;
      author_name: string | null;
    }>(
      `SELECT p.slug, p.name, p.description, p.updated_at,
              COALESCE(SPLIT_PART(u.name, ' ', 1), 'builder') AS author_name
         FROM projects p
         JOIN users u ON u.id = p.user_id
        WHERE p.is_public = TRUE
          AND p.archived_at IS NULL
          AND EXISTS (
            SELECT 1 FROM project_files f
             WHERE f.project_id = p.id AND f.path = 'index.html'
          )
        ORDER BY p.updated_at DESC
        LIMIT $1`,
      [limit]
    );
    return rows.map((r) => ({
      slug: r.slug,
      name: r.name,
      description: r.description,
      updatedAt: r.updated_at,
      authorName: r.author_name || 'builder',
    }));
  } catch {
    return [];
  }
}

