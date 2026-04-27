import { getSessionUser } from '@/lib/auth';
import {
  getGithubStatus,
  disconnectGithub,
} from '@/lib/services/integrationService';
import { apiOkLegacy, apiUnauthenticated } from '@/lib/api-response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  const status = await getGithubStatus(user.id);
  return apiOkLegacy(status as unknown as Record<string, unknown>);
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  await disconnectGithub(user.id);
  return apiOkLegacy({ ok: true });
}
