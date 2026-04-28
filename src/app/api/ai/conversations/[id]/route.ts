import 'server-only';
import { NextResponse } from 'next/server';

import {
  archiveConversation,
  getConversation,
  listMessages,
} from '@/core/ai/conversations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/conversations/[id]?userId=...
 *
 * Retorna `{ conversation, messages }` ou 404.
 * Aplica ownership: se a conversa tem `user_id` e não bate, devolve 404
 * (evita enumeration de IDs).
 */
export async function GET(
  req: Request,
  { params }: { params: { id: string } },
) {
  const url = new URL(req.url);
  const userId = url.searchParams.get('userId') ?? undefined;
  const conversation = await getConversation(params.id, userId);
  if (!conversation) {
    return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 });
  }
  const messages = await listMessages(conversation.id);
  return NextResponse.json({ ok: true, conversation, messages });
}

/**
 * DELETE /api/ai/conversations/[id]?userId=...
 *
 * Soft-delete: marca `archived_at = NOW()`. Mensagens permanecem.
 */
export async function DELETE(
  req: Request,
  { params }: { params: { id: string } },
) {
  const url = new URL(req.url);
  const userId = url.searchParams.get('userId') ?? undefined;
  const ok = await archiveConversation(params.id, userId);
  if (!ok) return NextResponse.json({ ok: false, error: 'not_found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
