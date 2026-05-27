import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/infra/db';
import { verifyWebhookSignature } from '@/modules/integrations/github';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GitHub webhook receiver.
 * Configure in your GitHub App / repo settings:
 *   URL:    {NEXT_PUBLIC_APP_URL}/api/integrations/github/webhook
 *   Secret: GITHUB_WEBHOOK_SECRET (env)
 *   Type:   application/json
 */
export async function POST(req: NextRequest) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'webhook not configured' }, { status: 503 });
  }

  const raw = await req.text();
  const sig = req.headers.get('x-hub-signature-256');
  const ok = await verifyWebhookSignature(raw, sig, secret);
  if (!ok) return NextResponse.json({ error: 'invalid signature' }, { status: 401 });

  const event = req.headers.get('x-github-event') || 'unknown';
  const delivery = req.headers.get('x-github-delivery') || null;

  let payload: any = null;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const repo: string | null = payload?.repository?.full_name || null;
  const senderLogin: string | null = payload?.sender?.login || null;

  // Best-effort: link to a stored integration via the sender.
  let integrationId: number | null = null;
  if (senderLogin) {
    const rows = await query<{ id: number }>(
      `SELECT id FROM integrations WHERE provider='github' AND external_login=$1 LIMIT 1`,
      [senderLogin]
    );
    if (rows[0]) integrationId = rows[0].id;
  }

  // Truncate payload to keep events table manageable.
  const compactPayload = {
    action: payload?.action ?? null,
    ref: payload?.ref ?? null,
    head_commit: payload?.head_commit
      ? { id: payload.head_commit.id, message: payload.head_commit.message }
      : null,
    pull_request: payload?.pull_request
      ? {
          number: payload.pull_request.number,
          title: payload.pull_request.title,
          state: payload.pull_request.state,
          html_url: payload.pull_request.html_url,
        }
      : null,
    issue: payload?.issue
      ? { number: payload.issue.number, title: payload.issue.title, state: payload.issue.state }
      : null,
    sender: senderLogin,
  };

  await query(
    `INSERT INTO integration_events (integration_id, provider, event_type, external_event_id, repo, payload)
     VALUES ($1, 'github', $2, $3, $4, $5)`,
    [integrationId, event, delivery, repo, JSON.stringify(compactPayload)]
  );

  return NextResponse.json({ ok: true, event, repo });
}
