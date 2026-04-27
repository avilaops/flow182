import { redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import { isAdmin } from '@/modules/auth/admin';
import { listUserProjects } from '@/modules/projects';
import DashboardClient from './DashboardClient';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect('/signin');
  const projects = await listUserProjects(user.id);
  return <DashboardClient user={user} initialProjects={projects} isAdmin={isAdmin(user)} />;
}
