import { NextRequest, NextResponse } from 'next/server';
import { ai, type AIMessage } from '@/core/ai';
import { getSessionUser } from '@/modules/auth';
import { rateLimit } from '@/infra/rate-limit';
import { logLlmCall } from '@/core/ai/llm-log';
import { guardInput, guardOutput } from '@/core/ai/llm-guard';
import { trackEvent } from '@/modules/analytics';
import { recordAICost } from '@/core/ai/cost-tracker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 30;
const RL_WINDOW = 60;

/**
 * GET /api/ai/chat
 * 
 * Health check - mostra modelos disponíveis e status
 */
export async function GET() {
  try {
    const models = await ai.listModels();
    const health = await ai.healthCheck();

    return NextResponse.json({
      ok: true,
      models: models.slice(0, 5), // primeiros 5
      totalModels: models.length,
      providers: health,
      defaultModel: process.env.OLLAMA_MODEL || 'gemma3:4b',
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}

/**
 * POST /api/ai/chat
 * 
 * Chat unificado - suporta qualquer modelo de qualquer provider
 * 
 * Body:
 * {
 *   model?: string,          // ex: 'ollama:gemma3:4b' ou 'groq:llama-3.3-70b-versatile'
 *   messages: AIMessage[],   // histórico de mensagens
 *   temperature?: number,
 *   maxTokens?: number,
 *   stream?: boolean
 * }
 */
export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  let modelUsed: string | null = null;

  try {
    // Auth
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit
    const rl = await rateLimit(`ai-chat:${user.id}`, RL_MAX, RL_WINDOW);
    if (!rl.ok) {
      trackEvent('ai_chat_rate_limited', { userId: user.id });
      return NextResponse.json(
        { error: 'Too many requests', resetIn: rl.resetIn },
        { status: 429 },
      );
    }

    // Parse body
    const body = await req.json();
    const {
      model = process.env.OLLAMA_MODEL || 'ollama:gemma3:4b',
      messages = [],
      temperature = 0.6,
      maxTokens = 8000,
      stream = false,
    } = body;

    modelUsed = model;

    // Validação
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: 'messages array is required' },
        { status: 400 },
      );
    }

    // Guard input (última mensagem do usuário)
    const lastUserMsg = messages.filter((m: AIMessage) => m.role === 'user').pop();
    if (lastUserMsg) {
      const guardResult = guardInput(messages);
      if (!guardResult.ok) {
        trackEvent('ai_chat_blocked', {
          userId: user.id,
          props: { flags: guardResult.flags.join(',') },
        });

        await logLlmCall({
          userId: user.id,
          projectId: null,
          model: modelUsed,
          promptChars: lastUserMsg.content.length,
          responseChars: 0,
          tokens: null,
          latencyMs: Date.now() - startedAt,
          status: 'rejected',
          flags: guardResult.flags,
          error: guardResult.reason,
        });

        return NextResponse.json(
          {
            error: 'Input blocked by safety filter',
            reason: guardResult.reason,
            flags: guardResult.flags,
          },
          { status: 400 },
        );
      }
    }

    // Streaming
    if (stream) {
      const streamResult = await ai.stream({
        model,
        messages,
        temperature,
        maxTokens,
      });

      return new Response(streamResult, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        },
      });
    }

    // Completion normal
    const result = await ai.complete({
      model,
      messages,
      temperature,
      maxTokens,
    });

    // Guard output
    const outputGuard = guardOutput(result.content);
    if (outputGuard.flags.length > 0) {
      trackEvent('ai_chat_output_flagged', {
        userId: user.id,
        props: { flags: outputGuard.flags.join(',') },
      });
    }

    // Log sucesso
    await logLlmCall({
      userId: user.id,
      projectId: null,
      model: result.model,
      promptChars: messages.map((m: AIMessage) => m.content).join('').length,
      responseChars: result.content.length,
      tokens: result.totalTokens,
      latencyMs: Date.now() - startedAt,
      status: 'ok',
      flags: outputGuard.flags,
      error: null,
    });

    // Registra custos (se houver pricing disponível)
    if (result.usage) {
      // Busca pricing do modelo
      const allModels = await ai.listModels();
      const modelInfo = allModels.find((m) => m.id === model);

      if (modelInfo?.pricing) {
        recordAICost(
          user.id,
          result.provider,
          result.model,
          result.usage.promptTokens,
          result.usage.completionTokens,
          modelInfo.pricing,
        );
      }
    }

    trackEvent('ai_chat_success', {
      userId: user.id,
      props: { model: result.model, provider: result.provider },
    });

    return NextResponse.json({
      ok: true,
      content: outputGuard.text,
      model: result.model,
      provider: result.provider,
      tokens: result.totalTokens,
      latencyMs: Date.now() - startedAt,
      flags: outputGuard.flags,
    });
  } catch (err: any) {
    const user = await getSessionUser();

    await logLlmCall({
      userId: user?.id || null,
      projectId: null,
      model: modelUsed,
      promptChars: 0,
      responseChars: 0,
      tokens: null,
      latencyMs: Date.now() - startedAt,
      status: 'error',
      flags: [],
      error: err.message,
    });

    return NextResponse.json(
      {
        ok: false,
        error: err.message,
        latencyMs: Date.now() - startedAt,
      },
      { status: 500 },
    );
  }
}
