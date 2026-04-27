import 'server-only';
import { query, queryOne } from '@/infra/db';

export type AdminUserRow = {
  id: number;
  email: string;
  name: string | null;
  plan: string;
  plan_status: string | null;
  credits: number;
  stripe_customer_id: string | null;
  created_at: string;
  updated_at: string;
  project_count: number;
};

export type AdminUsersResult = {
  rows: AdminUserRow[];
  total: number;
  page: number;
  pageSize: number;
  totals: {
    users: number;
    free: number;
    pro: number;
    business: number;
    paying: number;
  };
};

export async function getAdminUsers(opts: {
  page?: number;
  pageSize?: number;
  search?: string;
  plan?: string; // 'all' | 'free' | 'pro' | 'business'
} = {}): Promise<AdminUsersResult> {
  const page = Math.max(1, Math.floor(opts.page || 1));
  const pageSize = Math.min(100, Math.max(10, Math.floor(opts.pageSize || 25)));
  const offset = (page - 1) * pageSize;
  const search = (opts.search || '').trim().toLowerCase();
  const plan = (opts.plan || 'all').trim().toLowerCase();

  const where: string[] = [];
  const params: any[] = [];
  if (search) {
    params.push(`%${search}%`);
    where.push(`(LOWER(u.email) LIKE $${params.length} OR LOWER(COALESCE(u.name,'')) LIKE $${params.length})`);
  }
  if (plan && plan !== 'all') {
    params.push(plan);
    where.push(`u.plan = $${params.length}`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne<{ count: string }>(
    `SELECT COUNT(*)::int AS count FROM users u ${whereSql}`,
    params,
  );
  const total = Number(totalRow?.count || 0);

  params.push(pageSize, offset);
  const rows = await query<AdminUserRow>(
    `SELECT
       u.id, u.email, u.name, u.plan, u.plan_status, u.credits,
       u.stripe_customer_id, u.created_at, u.updated_at,
       COALESCE(p.cnt, 0)::int AS project_count
     FROM users u
     LEFT JOIN (
       SELECT user_id, COUNT(*)::int AS cnt FROM projects GROUP BY user_id
     ) p ON p.user_id = u.id
     ${whereSql}
     ORDER BY u.created_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  const totals = await queryOne<{
    users: string; free: string; pro: string; business: string; paying: string;
  }>(
    `SELECT
       COUNT(*)::int AS users,
       SUM(CASE WHEN plan='free' THEN 1 ELSE 0 END)::int AS free,
       SUM(CASE WHEN plan='pro' THEN 1 ELSE 0 END)::int AS pro,
       SUM(CASE WHEN plan='business' THEN 1 ELSE 0 END)::int AS business,
       SUM(CASE WHEN plan_status='active' THEN 1 ELSE 0 END)::int AS paying
     FROM users`,
  );

  return {
    rows,
    total,
    page,
    pageSize,
    totals: {
      users: Number(totals?.users || 0),
      free: Number(totals?.free || 0),
      pro: Number(totals?.pro || 0),
      business: Number(totals?.business || 0),
      paying: Number(totals?.paying || 0),
    },
  };
}
