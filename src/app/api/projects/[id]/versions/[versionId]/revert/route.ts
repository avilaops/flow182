import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  appendMessage,
  getVersionOrThrow,
  saveHtml,
} from '@/lib/services/projectService';
import { BaseAppError } from '@/lib/errors';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import {
  apiOkLegacy,
  apiUnauthenticated,
  apiFail,
  apiFromAppError,
} from '@/lib/api-response';
import { withObservability } from '@/lib/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 20;
const RL_WINDOW = 60;

function parseId(s: string): number | null {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; versionId: string } },
) {
  return withObservability(req, async (tag) => {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  tag.userId = user.id;

  const projectId = parseId(params.id);
  const versionId = parseId(params.versionId);
  if (!projectId || !versionId) {
    return apiFail('bad id', 400, { code: 'BAD_REQUEST' });
  }

  const rl = await rateLimit(`revert:user:${user.id}`, RL_MAX, RL_WINDOW);
  if (!rl.ok) {
    return apiFail(
      `Muitas reversões. Tente em ${rl.resetIn}s.`,
      429,
      { code: 'RATE_LIMITED', headers: rateLimitHeaders(rl) },
    );
  }

  let version;
  try {
    version = await getVersionOrThrow(user.id, projectId, versionId);
  } catch (e) {
    if (e instanceof BaseAppError) return apiFromAppError(e, rateLimitHeaders(rl));
    throw e;
  }

  const note = `reverteu para versão #${versionId}`;
  await saveHtml(projectId, version.html, 'revert', note);

  const created = new Date(version.created_at).toLocaleString('pt-BR');
  await appendMessage(
    projectId,
    'system',
    `Revertido para versão #${versionId} (criada em ${created})`,
  );

  return apiOkLegacy(
    { ok: true, html: version.html },
    { headers: rateLimitHeaders(rl) },
  );
  });
}
