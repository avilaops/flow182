import 'server-only';
import { NextResponse } from 'next/server';

import {
  createConversation,
  listConversations,
} from '@/core/ai/conversations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/conversations?userId=...&limit=50
 *
 * Lista conversas do usuário (não arquivadas) ordenadas por updated_at DESC.
 * Sem `userId`: lista globais (user_id IS NULL) — usado em ambiente local.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const userId = url.searchParams.get('userId') ?? undefined;
  const limit = Number(url.searchParams.get('limit') ?? '50') || 50;
  try {
    const rows = await listConversations({ userId, limit });
    return NextResponse.json({ ok: true, conversations: rows });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}

/**
 * POST /api/ai/conversations
 * Body: `{ app?, mode?, userId?, title? }`
 *
 * Cria uma nova conversa vazia e retorna a row.
 */
export async function POST(req: Request) {
  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const app = typeof raw.app === 'string' ? raw.app : 'flow182';
  const mode =
    raw.mode === 'edit' || raw.mode === 'agent' ? (raw.mode as string) : 'ask';
  const userId = typeof raw.userId === 'string' ? raw.userId : undefined;
  const title = typeof raw.title === 'string' ? raw.title : undefined;

  try {
    const row = await createConversation({ userId, app, mode, title });
    return NextResponse.json({ ok: true, conversation: row });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}
