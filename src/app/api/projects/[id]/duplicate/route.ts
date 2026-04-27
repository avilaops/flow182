import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { cloneProject } from '@/lib/services/projectService';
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

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  const id = parseId(params.id);
  if (!id) return apiFail('bad id', 400, { code: 'BAD_REQUEST' });
  try {
    const cloned = await cloneProject(user.id, id);
    return apiOkLegacy({ project: cloned });
  } catch (e) {
    if (e instanceof BaseAppError) return apiFromAppError(e);
    throw e;
  }
}
