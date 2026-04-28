import 'server-only';
import { NextResponse } from 'next/server';

import { bootstrapProviders } from '@/core/ai/layer';
import { streamWithContext } from '@/core/ai/context';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/ai/chat/stream — Server-Sent Events.
 *
 * Body: `{ app?, userId?, mode?, query }` (idêntico a /api/ai/chat).
 *
 * Eventos SSE:
 *   event: meta   data: { provider, model, scopes, ragHits, tools }
 *   event: delta  data: { content: "<pedaço>" }   (vários)
 *   event: done   data: { latencyMs, totalChars }
 *   event: error  data: { error: "<mensagem>" }
 *
 * Cliente: `EventSource` ou `fetch` + `ReadableStream`.
 */
export async function POST(req: Request) {
  bootstrapProviders();
  const body = (await req.json().catch(() => null)) as
    | { app?: unknown; userId?: unknown; mode?: unknown; query?: unknown }
    | null;

  if (!body || typeof body.query !== 'string' || body.query.trim().length === 0) {
    return NextResponse.json(
      { ok: false, error: 'invalid_body', expected: '{ app?, userId?, mode?, query }' },
      { status: 400 },
    );
  }

  const app = typeof body.app === 'string' ? body.app : 'flow182';
  const userId = typeof body.userId === 'string' ? body.userId : undefined;
  const mode =
    body.mode === 'edit' || body.mode === 'agent' ? body.mode : ('ask' as const);
  const query = body.query;

  const encoder = new TextEncoder();
  const t0 = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(payload));
      };

      let totalChars = 0;
      try {
        const it = streamWithContext(
          {
            app,
            userId,
            mode,
            messages: [{ role: 'user', content: query }],
          },
          {
            onContext: (ctx) => {
              send('meta', {
                app: ctx.meta.app,
                mode: ctx.meta.mode,
                scopes: ctx.meta.scopes,
                ragHits: ctx.ragChunks.length,
                tools: ctx.tools.map((t) => t.name),
              });
            },
          },
        );

        for await (const chunk of it) {
          if (chunk.delta) {
            totalChars += chunk.delta.length;
            send('delta', { content: chunk.delta });
          }
          if (chunk.done) break;
        }

        send('done', { latencyMs: Date.now() - t0, totalChars });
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
