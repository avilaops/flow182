import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { createIssue } from '@/modules/integrations/github';
import { rateLimit } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const rl = await rateLimit(`gh:issue:${user.id}`, 30, 3600);
  if (!rl.ok) {
    return NextResponse.json({ error: 'rate_limited', remaining: rl.remaining }, { status: 429 });
  }

  let body: { repo?: unknown; title?: unknown; body?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const repo = typeof body.repo === 'string' ? body.repo.trim() : '';
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const text = typeof body.body === 'string' ? body.body : '';

  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    return NextResponse.json({ error: 'invalid_repo' }, { status: 400 });
  }
  if (!title || title.length > 256) {
    return NextResponse.json({ error: 'invalid_title' }, { status: 400 });
  }
  if (text.length > 10_000) {
    return NextResponse.json({ error: 'body_too_long' }, { status: 400 });
  }

  try {
    const issue = await createIssue(user.id, repo, title, text);
    return NextResponse.json({ ok: true, issue });
  } catch (e: any) {
    const msg = String(e?.message || '').slice(0, 200);
    if (msg.includes('not connected')) {
      return NextResponse.json({ error: 'not_connected' }, { status: 412 });
    }
    return NextResponse.json({ error: 'github_error', detail: msg }, { status: 502 });
  }
}
