import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { listUserProjects, createProject } from '@/modules/projects';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const projects = await listUserProjects(user.id);
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  // Anti spam de criação de projetos: 20/usuário/hora.
  const rl = await rateLimit(`projects:create:${user.id}`, 20, 3600);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitos projetos criados. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }
  try {
    const body = await req.json().catch(() => ({}));
    const name = (typeof body?.name === 'string' && body.name.trim()) || 'Novo App';
    const description = typeof body?.description === 'string' ? body.description : undefined;
    const project = await createProject(user.id, name.slice(0, 120), description?.slice(0, 500));
    return NextResponse.json({ project }, { headers: rateLimitHeaders(rl) });
  } catch (e: any) {
    console.error('[api/projects POST]', e);
    return NextResponse.json({ error: 'Não foi possível criar o projeto agora.' }, { status: 500 });
  }
}
