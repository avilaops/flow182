import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  getProject,
  updateProject,
  deleteProject,
  listMessages,
  getLatestHtml,
} from '@/lib/projects';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function parseId(idStr: string): number | null {
  const n = Number(idStr);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const project = await getProject(user.id, id);
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const [messages, html] = await Promise.all([
    listMessages(id),
    getLatestHtml(id),
  ]);
  return NextResponse.json({ project, messages, html });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const rl = await rateLimit(`project:write:${user.id}`, 60, 60);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas alterações. Tente novamente em ${Math.ceil(rl.resetIn)} s.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }
  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const body = await req.json().catch(() => ({}));
  const project = await updateProject(user.id, id, {
    name: typeof body?.name === 'string' ? body.name.slice(0, 120) : undefined,
    description: typeof body?.description === 'string' ? body.description.slice(0, 500) : undefined,
    is_public: typeof body?.is_public === 'boolean' ? body.is_public : undefined,
  });
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ project });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const rl = await rateLimit(`project:write:${user.id}`, 60, 60);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas alterações. Tente novamente em ${Math.ceil(rl.resetIn)} s.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }
  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const ok = await deleteProject(user.id, id);
  if (!ok) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
