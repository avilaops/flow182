import { redirect, notFound } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import { isAdmin } from '@/modules/auth/admin';
import { getFunnelMetrics } from '@/modules/analytics/funnel';
import FunnelClient from './FunnelClient';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function FunnelPage({
  searchParams,
}: {
  searchParams: { range?: string };
}) {
  const user = await getSessionUser();
  if (!user) redirect('/signin?next=/dashboard/admin/funnel');
  if (!isAdmin(user)) notFound(); // 404 instead of 403 — don't leak existence

  const range = Math.max(1, Math.min(365, Number(searchParams.range) || 30));
  const metrics = await getFunnelMetrics(range);
  return <FunnelClient metrics={metrics} userEmail={user.email} />;
}
