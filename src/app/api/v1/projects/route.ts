import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { listUserProjects, createProject } from '@/modules/projects';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/projects
 *
 * Lista todos os projetos do usuário autenticado.
 * Suporta paginação e filtros.
 *
 * Query params:
 *  - limit: número máximo de resultados (default: 50, max: 100)
 *  - offset: offset para paginação (default: 0)
 *  - status: filtrar por status (draft, published, archived)
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { success: false, error: 'unauthenticated' },
      { status: 401 }
    );
  }

  const url = new URL(req.url);
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50'), 100);
  const offset = Math.max(parseInt(url.searchParams.get('offset') || '0'), 0);

  const projects = await listUserProjects(user.id);

  // Paginação simples (TODO: implementar no DB)
  const paginatedProjects = projects.slice(offset, offset + limit);

  return NextResponse.json({
    success: true,
    data: {
      projects: paginatedProjects,
      total: projects.length,
      limit,
      offset,
    },
    meta: {
      version: 'v1',
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * POST /api/v1/projects
 *
 * Cria um novo projeto.
 *
 * Body:
 *  - name: string (required)
 *  - description?: string
 *  - template?: string
 *  - blocks?: string[]
 *
 * Rate limit: 20 projetos/hora por usuário
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { success: false, error: 'unauthenticated' },
      { status: 401 }
    );
  }

  // Anti spam: 20 projetos/hora
  const rl = await rateLimit(`projects:create:${user.id}`, 20, 3600);
  if (!rl.ok) {
    return NextResponse.json(
      {
        success: false,
        error: 'rate_limited',
        message: `Muitos projetos criados. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.`,
        retryAfter: rl.resetIn,
      },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));

    // Validação
    const name = (typeof body?.name === 'string' && body.name.trim()) || 'Novo App';
    const description = typeof body?.description === 'string' ? body.description : undefined;

    const project = await createProject(
      user.id,
      name.slice(0, 120),
      description?.slice(0, 500)
    );

    return NextResponse.json(
      {
        success: true,
        data: { project },
        meta: {
          version: 'v1',
          timestamp: new Date().toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (e: any) {
    console.error('[api/v1/projects POST]', e);
    return NextResponse.json(
      {
        success: false,
        error: 'internal_error',
        message: e.message,
      },
      { status: 500 }
    );
  }
}
