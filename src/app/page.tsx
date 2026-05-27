import LandingClient from './LandingClient';
import { getPublicStats, getRecentPublicProjects } from '@/modules/marketing/stats';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function LandingPage() {
  const [stats, showcase] = await Promise.all([
    getPublicStats(),
    getRecentPublicProjects(6),
  ]);
  return <LandingClient stats={stats} showcase={showcase} />;
}
