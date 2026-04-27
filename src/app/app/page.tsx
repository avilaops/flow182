import { redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import BuilderClient from './BuilderClient';

export default async function AppPage() {
  const user = await getSessionUser();
  if (!user) redirect('/signin');
  return <BuilderClient user={user} />;
}
