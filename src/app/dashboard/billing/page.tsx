import { redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import { getUsageSnapshot } from '@/modules/billing/usage';
import BillingClient from './BillingClient';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function BillingPage() {
  const user = await getSessionUser();
  if (!user) redirect('/signin?next=/dashboard/billing');
  const usage = await getUsageSnapshot(user.id);
  if (!usage) redirect('/dashboard');
  return <BillingClient user={user} usage={usage} />;
}
