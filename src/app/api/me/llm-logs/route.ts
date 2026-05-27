import { NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { query } from '@/infra/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Returns the authenticated user's last LLM calls (audit log).
 * Useful for "Usage" tab in settings and for client-side debugging.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const rows = await query<{
    id: string;
    project_id: number | null;
    model: string | null;
    prompt_chars: number;
    response_chars: number;
    tokens: number | null;
    latency_ms: number;
    status: string;
    flags: string[];
    created_at: string;
  }>(
    `SELECT id, project_id, model, prompt_chars, response_chars, tokens,
            latency_ms, status, flags, created_at
     FROM llm_logs
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 50`,
    [user.id]
  );

  return NextResponse.json({ logs: rows });
}
