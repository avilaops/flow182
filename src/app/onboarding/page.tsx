import { redirect } from 'next/navigation';
import { getSessionUser } from '@/modules/auth';
import OnboardingClient from './OnboardingClient';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect('/signin');
  return <OnboardingClient />;
}
