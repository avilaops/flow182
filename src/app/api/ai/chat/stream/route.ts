import 'server-only';
import { NextResponse } from 'next/server';

import { bootstrapProviders } from '@/core/ai/layer';
import { streamWithContext } from '@/core/ai/context';
import { checkApiKeyOptional, checkRateLimit, rateLimitKeyFor } from '@/core/ai/security';
import { bootstrapObservability } from '@/core/ai/observability';
import {
  appendMessage,
  getConversation,
  isUuid,
  setConversationTitle,
} from '@/core/ai/conversations';

import { parseChatBody } from '../../_lib/parse-body';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/ai/chat/stream — Server-Sent Events.
 *
 * Body:
 *  - { app?, userId?, mode?, query | messages[] }
 *  - opcional conversationId: <uuid> → persiste user-turn + assistant-turn
 *    em i_conversations/i_messages. Falhas de DB NÃO derrubam o stream.
 *
 * Eventos SSE:
 *   event: meta   data: { app, mode, scopes, ragHits, tools, conversationId? }
 *   event: delta  data: { content }
 *   event: done   data: { latencyMs, totalChars, conversationId? }
 *   event: error  data: { error }
 */
export async function POST(req: Request) {
  bootstrapProviders();
  bootstrapObservability();

  const auth = checkApiKeyOptional(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const rl = checkRateLimit(rateLimitKeyFor(req, auth.key));
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: 'rate_limited', resetAt: rl.resetAt, capacity: rl.capacity },
      {
        status: 429,
        headers: {
          'x-ratelimit-remaining': String(rl.remaining),
          'x-ratelimit-reset': String(rl.resetAt),
        },
      },
    );
  }

  const raw = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = parseChatBody(raw);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, expected: parsed.expected },
      { status: parsed.status },
    );
  }
  const { app, userId, mode, messages, model } = parsed.body;
  const conversationId =
    raw && typeof raw.conversationId === 'string' && isUuid(raw.conversationId)
      ? raw.conversationId
      : null;

  let validConversationId: string | null = null;
  if (conversationId) {
    const conv = await getConversation(conversationId, userId).catch(() => null);
    if (conv) validConversationId = conv.id;
  }

  // Persiste user turn antes do stream (best-effort).
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
  if (validConversationId && lastUserMsg) {
    appendMessage({
      conversationId: validConversationId,
      role: 'user',
      content: lastUserMsg.content,
    }).catch((err) => console.error('[chat/stream] appendMessage(user) failed:', err));
    if (messages.filter((m) => m.role === 'user').length === 1) {
      setConversationTitle(validConversationId, lastUserMsg.content.slice(0, 60)).catch(
        () => undefined,
      );
    }
  }

  const encoder = new TextEncoder();
  const t0 = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        const payload = event: \ndata: \n\n;
        controller.enqueue(encoder.encode(payload));
      };

      let totalChars = 0;
      let assistantBuf = '';
      try {
        const it = streamWithContext(
          { app, userId, mode, messages, ...(model ? { override: { model } } : {}) },
          {
            onContext: (ctx) => {
              send('meta', {
                app: ctx.meta.app,
                mode: ctx.meta.mode,
                scopes: ctx.meta.scopes,
                ragHits: ctx.ragChunks.length,
                tools: ctx.tools.map((t) => t.name),
                conversationId: validConversationId,
              });
            },
          },
        );

        for await (const chunk of it) {
          if (chunk.delta) {
            totalChars += chunk.delta.length;
            assistantBuf += chunk.delta;
            send('delta', { content: chunk.delta });
          }
          if (chunk.done) break;
        }

        const latencyMs = Date.now() - t0;
        send('done', {
          latencyMs,
          totalChars,
          conversationId: validConversationId,
        });

        if (validConversationId && assistantBuf) {
          appendMessage({
            conversationId: validConversationId,
            role: 'assistant',
            content: assistantBuf,
            meta: { latencyMs, totalChars, app, mode },
          }).catch((err) =>
            console.error('[chat/stream] appendMessage(assistant) failed:', err),
          );
        }
      } catch (e) {
        send('error', { error: e instanceof Error ? e.message : String(e) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  });
}
