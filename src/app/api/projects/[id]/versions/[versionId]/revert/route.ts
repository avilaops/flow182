import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { appendMessage, getProjectVersion, saveHtml } from '@/lib/projects';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 20;
const RL_WINDOW = 60;

function parseId(s: string): number | null {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string; versionId: string } },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const projectId = parseId(params.id);
  const versionId = parseId(params.versionId);
  if (!projectId || !versionId) {
    return NextResponse.json({ error: 'bad id' }, { status: 400 });
  }

  const rl = await rateLimit(`revert:user:${user.id}`, RL_MAX, RL_WINDOW);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas reversões. Tente em ${rl.resetIn}s.` },
      { status: 429, headers: rateLimitHeaders(rl) },
    );
  }

  const version = await getProjectVersion(user.id, projectId, versionId);
  if (!version) {
    return NextResponse.json(
      { error: 'not found' },
      { status: 404, headers: rateLimitHeaders(rl) },
    );
  }

  const note = `reverteu para versão #${versionId}`;
  await saveHtml(projectId, version.html, 'revert', note);

  const created = new Date(version.created_at).toLocaleString('pt-BR');
  await appendMessage(
    projectId,
    'system',
    `Revertido para versão #${versionId} (criada em ${created})`,
  );

  return NextResponse.json(
    { ok: true, html: version.html },
    { headers: rateLimitHeaders(rl) },
  );
}
