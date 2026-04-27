import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { importProject, importProjectBundle } from '@/modules/projects';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const rl = await rateLimit(`projects:import:${user.id}`, 10, 3600);
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'rate limit' },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  // Defensive size cap before JSON.parse — clients shouldn't send giant blobs.
  const len = Number(req.headers.get('content-length') || '0');
  if (len && len > MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ error: 'payload too large' }, { status: 413 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  // Detect single-project export vs bundle by the format discriminator.
  const fmt =
    raw && typeof raw === 'object' ? (raw as { format?: unknown }).format : null;

  try {
    if (fmt === 'flow182.projects.bundle') {
      const result = await importProjectBundle(
        user.id,
        raw as Parameters<typeof importProjectBundle>[1]
      );
      return NextResponse.json(result, { headers: rateLimitHeaders(rl) });
    }
    const project = await importProject(user.id, raw as Parameters<typeof importProject>[1]);
    return NextResponse.json({ project }, { headers: rateLimitHeaders(rl) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'import failed';
    return NextResponse.json({ error: msg }, { status: 400, headers: rateLimitHeaders(rl) });
  }
}
