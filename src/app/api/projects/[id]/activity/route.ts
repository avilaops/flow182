import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getProjectOrThrow } from '@/lib/services/projectService';
import { listProjectLlmCalls } from '@/lib/llm-log';
import { BaseAppError } from '@/lib/errors';
import {
  apiOkLegacy,
  apiUnauthenticated,
  apiFail,
  apiFromAppError,
} from '@/lib/api-response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function parseId(s: string): number | null {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  const id = parseId(params.id);
  if (!id) return apiFail('bad id', 400, { code: 'BAD_REQUEST' });
  try {
    await getProjectOrThrow(user.id, id);
  } catch (e) {
    if (e instanceof BaseAppError) return apiFromAppError(e);
    throw e;
  }
  const calls = await listProjectLlmCalls(user.id, id, 20);
  return apiOkLegacy({ calls });
}
