import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { forkPublicProject } from '@/modules/projects';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  // Anti scraping: 30 forks/usuário/hora.
  const rl = await rateLimit(`projects:fork:${user.id}`, 30, 3600);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitos forks. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }
  let body: any = {};
  try { body = await req.json(); } catch {}
  const slug = String(body?.slug || '').trim();
  if (!slug) return NextResponse.json({ error: 'slug obrigatório' }, { status: 400 });
  try {
    const cloned = await forkPublicProject(user.id, slug);
    if (!cloned) return NextResponse.json({ error: 'Projeto público não encontrado' }, { status: 404 });
    return NextResponse.json({ project: cloned }, { headers: rateLimitHeaders(rl) });
  } catch (e) {
    console.error('[api/projects/fork]', e);
    return NextResponse.json({ error: 'Não foi possível clonar agora.' }, { status: 500 });
  }
}
