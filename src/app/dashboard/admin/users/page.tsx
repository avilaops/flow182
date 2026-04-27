import { redirect, notFound } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import { isAdmin } from '@/modules/auth/admin';
import { getAdminUsers } from '@/modules/admin/users';
import UsersClient from './UsersClient';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: { page?: string; q?: string; plan?: string };
}) {
  const user = await getSessionUser();
  if (!user) redirect('/signin?next=/dashboard/admin/users');
  if (!isAdmin(user)) notFound();

  const page = Math.max(1, Number(searchParams.page) || 1);
  const search = (searchParams.q || '').slice(0, 200);
  const plan = (searchParams.plan || 'all').slice(0, 32);

  const data = await getAdminUsers({ page, search, plan });
  return <UsersClient data={data} userEmail={user.email} initialSearch={search} initialPlan={plan} />;
}
