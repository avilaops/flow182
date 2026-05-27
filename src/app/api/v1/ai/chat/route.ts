import { NextResponse } from 'next/server';

import { bootstrapProviders } from '@/core/ai/layer';
import { sendWithContext } from '@/core/ai/context';
import { checkApiKeyOptional, checkRateLimit, rateLimitKeyFor } from '@/core/ai/security';
import { bootstrapObservability } from '@/core/ai/observability';

import { parseChatBody } from '../../../ai/_lib/parse-body';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/ai/chat
 *
 * Healthcheck da API de chat versionada.
 * Mostra provider, model e configurações (sem expor keys).
 */
export async function GET() {
  bootstrapProviders();
  return NextResponse.json({
    success: true,
    data: {
      provider: process.env.AI_PROVIDER ?? 'ollama',
      model: process.env.OLLAMA_MODEL ?? 'gemma4',
      fallback: process.env.AI_FALLBACK_PROVIDERS ?? '',
      hasGroq: Boolean(process.env.GROQ_API_KEY),
    },
    meta: {
      version: 'v1',
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * POST /api/v1/ai/chat
 *
 * Chat com IA usando o pipeline completo (RAG + context + orchestration).
 *
 * Body:
 *  - query: string (single-shot)
 *  - messages: array (multi-turn)
 *  - app?: string
 *  - userId?: number
 *  - mode?: string
 *
 * Retorna:
 *  - success: boolean
 *  - data: { content, provider, model, tokens, latencyMs, ragHits, scopes, attempts }
 *  - meta: { version, timestamp }
 *
 * Rate limit: 60/min (API key) ou 20/min (session)
 */
export async function POST(req: Request) {
  bootstrapProviders();
  bootstrapObservability();

  const auth = checkApiKeyOptional(req);
  if (!auth.ok) {
    return NextResponse.json(
      {
        success: false,
        error: auth.error,
        message: 'Authentication required',
      },
      { status: auth.status }
    );
  }

  const rl = checkRateLimit(rateLimitKeyFor(req, auth.key));
  if (!rl.ok) {
    return NextResponse.json(
      {
        success: false,
        error: 'rate_limited',
        message: 'Too many requests',
        retryAfter: rl.resetAt - Date.now(),
        capacity: rl.capacity,
      },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } }
    );
  }

  try {
    const body = await parseChatBody(req);
    if (!body.ok) {
      return NextResponse.json(
        {
          success: false,
          error: 'invalid_body',
          message: body.error,
        },
        { status: 400 }
      );
    }

    const t0 = Date.now();
    const { app, userId, mode, messages, model } = body.body;
    const result = await sendWithContext({
      app,
      userId,
      mode,
      messages,
      ...(model ? { override: { model } } : {}),
    });

    return NextResponse.json({
      success: true,
      data: {
        content: result.content,
        provider: result.provider,
        model: result.model,
        tokens: result.tokens,
        latencyMs: Date.now() - t0,
        ragHits: result.context.ragChunks.length,
        tools: result.context.tools.map((t) => t.name),
        scopes: result.context.meta.scopes,
        attempts: result.attempts,
      },
      meta: {
        version: 'v1',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (e) {
    console.error('[api/v1/ai/chat POST]', e);
    return NextResponse.json(
      {
        success: false,
        error: 'internal_error',
        message: e instanceof Error ? e.message : String(e),
      },
      { status: 500 }
    );
  }
}
