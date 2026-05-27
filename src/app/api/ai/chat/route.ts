import { NextResponse } from 'next/server';

import { bootstrapProviders } from '@/core/ai/layer';
import { sendWithContext } from '@/core/ai/context';
import { checkApiKeyOptional, checkRateLimit, rateLimitKeyFor } from '@/core/ai/security';
import { bootstrapObservability } from '@/core/ai/observability';
import { parseChatBody } from '../_lib/parse-body';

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
    model: process.env.OLLAMA_MODEL ?? 'gemma4',
    fallback: process.env.AI_FALLBACK_PROVIDERS ?? '',
    hasGroq: Boolean(process.env.GROQ_API_KEY),
  });
}

/**
 * POST /api/ai/chat — pipeline completo.
 *
 * Body (uma das formas):
 *  - { app?, userId?, mode?, query }           — single-shot
 *  - { app?, userId?, mode?, messages: [...] } — multi-turn (histórico)
 *
 * Retorna { ok, content, provider, model, tokens, latencyMs, ragHits, scopes, attempts }.
 * Erros respondem 400 (body inválido) ou 500 (falha na chain).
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

  const raw = await req.json().catch(() => null);
  const parsed = parseChatBody(raw);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error, expected: parsed.expected },
      { status: parsed.status },
    );
  }
  const { app, userId, mode, messages, model } = parsed.body;
  const t0 = Date.now();
  try {
    const r = await sendWithContext({
      app,
      userId,
      mode,
      messages,
      ...(model ? { override: { model } } : {}),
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
