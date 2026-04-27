import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  listUserProjects,
  createProjectWithSeed,
} from '@/lib/services/projectService';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import {
  apiOkLegacy,
  apiUnauthenticated,
  apiFail,
  apiServerError,
} from '@/lib/api-response';
import { withObservability } from '@/lib/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return withObservability(req, async (tag) => {
    const user = await getSessionUser();
    if (!user) return apiUnauthenticated();
    tag.userId = user.id;
    const projects = await listUserProjects(user.id);
    return apiOkLegacy({ projects });
  });
}

export async function POST(req: NextRequest) {
  return withObservability(req, async (tag) => {
    const user = await getSessionUser();
    if (!user) return apiUnauthenticated();
    tag.userId = user.id;
    // Anti spam de criação de projetos: 20/usuário/hora.
    const rl = await rateLimit(`projects:create:${user.id}`, 20, 3600);
    if (!rl.ok) {
      return apiFail(
        `Muitos projetos criados. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.`,
        429,
        { code: 'RATE_LIMITED', headers: rateLimitHeaders(rl) },
      );
    }
    try {
      const body = await req.json().catch(() => ({}));
      const project = await createProjectWithSeed(
        user.id,
        typeof body?.name === 'string' ? body.name : undefined,
        typeof body?.description === 'string' ? body.description : undefined,
      );
      return apiOkLegacy({ project }, { headers: rateLimitHeaders(rl) });
    } catch (e: any) {
      console.error('[api/projects POST]', e);
      return apiServerError('Não foi possível criar o projeto agora.');
    }
  });
}
