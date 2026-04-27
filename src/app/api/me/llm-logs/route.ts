import { getSessionUser } from '@/lib/auth';
import { listOwnLlmLogs } from '@/lib/services/userService';
import { apiOkLegacy, apiUnauthenticated } from '@/lib/api-response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Returns the authenticated user's last LLM calls (audit log).
 * Useful for "Usage" tab in settings and for client-side debugging.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  const logs = await listOwnLlmLogs(user.id, 50);
  return apiOkLegacy({ logs });
}
