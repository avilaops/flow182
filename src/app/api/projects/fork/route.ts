import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { forkPublicProject } from '@/lib/projects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  let body: any = {};
  try { body = await req.json(); } catch {}
  const slug = String(body?.slug || '').trim();
  if (!slug) return NextResponse.json({ error: 'slug obrigatório' }, { status: 400 });
  const cloned = await forkPublicProject(user.id, slug);
  if (!cloned) return NextResponse.json({ error: 'Projeto público não encontrado' }, { status: 404 });
  return NextResponse.json({ project: cloned });
}
