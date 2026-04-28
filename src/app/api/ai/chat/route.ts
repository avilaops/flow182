import 'server-only';
import { NextResponse } from 'next/server';

import { bootstrapProviders } from '@/core/ai/layer';
import { sendWithContext } from '@/core/ai/context';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/chat — healthcheck visível no navegador.
 *
 * Mostra qual provider/model está ativo e se o fallback / Groq estão
 * configurados. Não expõe a API key.
 */
export async function GET() {
  bootstrapProviders();
  return NextResponse.json({
    ok: true,
    provider: process.env.AI_PROVIDER ?? 'ollama',
    model: process.env.OLLAMA_MODEL ?? 'gemma4:31b-cloud',
    fallback: process.env.AI_FALLBACK_PROVIDERS ?? '',
    hasGroq: Boolean(process.env.GROQ_API_KEY),
  });
}

/**
 * POST /api/ai/chat — pipeline completo.
 *
 * Body: `{ app?, userId?, mode?, query }`
 * - `app` default `flow182`
 * - `mode` ∈ `ask|edit|agent`, default `ask`
 * - `query` (obrigatório) — texto do usuário
 *
 * Retorna `{ ok, content, provider, model, tokens, latencyMs, ragHits, scopes, attempts }`.
 * Erros respondem 400 (body inválido) ou 500 (falha na chain).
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

  const t0 = Date.now();
  try {
    const r = await sendWithContext({
      app,
      userId,
      mode,
      messages: [{ role: 'user', content: body.query }],
    });
    return NextResponse.json({
      ok: true,
      content: r.content,
      provider: r.provider,
      model: r.model,
      tokens: r.tokens,
      latencyMs: Date.now() - t0,
      ragHits: r.context.ragChunks.length,
      tools: r.context.tools.map((t) => t.name),
      scopes: r.context.meta.scopes,
      attempts: r.attempts,
    });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : String(e),
        latencyMs: Date.now() - t0,
      },
      { status: 500 },
    );
  }
}
