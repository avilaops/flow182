import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createGithubIssue } from '@/lib/services/integrationService';
import { BaseAppError, ForbiddenError } from '@/lib/errors';
import { rateLimit } from '@/lib/rate-limit';
import {
  apiOkLegacy,
  apiUnauthenticated,
  apiFail,
  apiFromAppError,
} from '@/lib/api-response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();

  const rl = await rateLimit(`gh:issue:${user.id}`, 30, 3600);
  if (!rl.ok) {
    return apiFail('rate_limited', 429, { code: 'RATE_LIMITED' });
  }

  let body: { repo?: unknown; title?: unknown; body?: unknown };
  try {
    body = await req.json();
  } catch {
    return apiFail('invalid json', 400, { code: 'BAD_REQUEST' });
  }

  const repo = typeof body.repo === 'string' ? body.repo.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const text = typeof body.body === 'string' ? body.body : '';

  try {
    const issue = await createGithubIssue(user.id, repo, title, text);
    return apiOkLegacy({ ok: true, issue });
  } catch (e) {
    // "not connected" preserva semântica antiga (412 = precondition failed).
    if (e instanceof ForbiddenError && e.message === 'not_connected') {
      return apiFail('not_connected', 412, { code: 'NOT_CONNECTED' });
    }
    if (e instanceof BaseAppError) return apiFromAppError(e);
    throw e;
  }
}
