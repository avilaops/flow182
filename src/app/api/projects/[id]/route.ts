import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import {
  getProject,
  updateProject,
  deleteProject,
  listMessages,
  getLatestHtml,
} from '@/modules/projects';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';
import { getBlock } from '@/core/builder/blocks';
import { getTemplate } from '@/core/builder/templates';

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

  // Validate template_id (must exist in registry, or null to clear).
  let template_id: string | null | undefined = undefined;
  if (body?.template_id === null) {
    template_id = null;
  } else if (typeof body?.template_id === 'string') {
    if (!getTemplate(body.template_id)) {
      return NextResponse.json({ error: 'template_id inválido' }, { status: 400 });
    }
    template_id = body.template_id;
  }

  // Validate blocks (must be array of known ids, max 20, or null to clear).
  let blocks: string[] | null | undefined = undefined;
  if (body?.blocks === null) {
    blocks = null;
  } else if (Array.isArray(body?.blocks)) {
    if (body.blocks.length > 20) {
      return NextResponse.json({ error: 'blocks: máximo 20' }, { status: 400 });
    }
    const cleaned: string[] = [];
    for (const b of body.blocks) {
      if (typeof b !== 'string' || !getBlock(b)) {
        return NextResponse.json({ error: `bloco inválido: ${b}` }, { status: 400 });
      }
      if (!cleaned.includes(b)) cleaned.push(b);
    }
    blocks = cleaned;
  }

  const project = await updateProject(user.id, id, {
    name: typeof body?.name === 'string' ? body.name.slice(0, 120) : undefined,
    description: typeof body?.description === 'string' ? body.description.slice(0, 500) : undefined,
    is_public: typeof body?.is_public === 'boolean' ? body.is_public : undefined,
    template_id,
    blocks,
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
