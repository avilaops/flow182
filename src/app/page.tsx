import LandingClient from './LandingClient';
import { getPublicStats } from '@/modules/marketing/stats';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function LandingPage() {
  const stats = await getPublicStats();
  return <LandingClient stats={stats} />;
}
