import { redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import SettingsClient from './SettingsClient';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/signin');
  return <SettingsClient user={user} />;
}
