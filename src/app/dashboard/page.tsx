import { redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import { isAdmin } from '@/modules/auth/admin';
import { listUserProjects } from '@/modules/projects';
import { getViewCountsForProjects } from '@/modules/analytics';
import DashboardClient from './DashboardClient';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect('/signin');
  const projects = await listUserProjects(user.id);
  const viewMap = await getViewCountsForProjects(projects.map((p) => p.id));
  const viewCounts: Record<number, number> = {};
  for (const [k, v] of viewMap) viewCounts[k] = v;
  return (
    <DashboardClient
      user={user}
      initialProjects={projects}
      isAdmin={isAdmin(user)}
      viewCounts={viewCounts}
    />
  );
}
