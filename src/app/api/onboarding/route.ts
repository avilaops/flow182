import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { OLLAMA_MODEL, ollamaChatCompletion } from '@/core/ai/ollama';
import { SYSTEM_PROMPT_BUILDER } from '@/core/ai/groq';
import { appendMessage, createProject, saveBuilderMeta, saveHtml } from '@/modules/projects';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';
import { logLlmCall } from '@/core/ai/llm-log';
import { guardOutput } from '@/core/ai/llm-guard';
import { classify, buildPromptFromClassifier } from '@/core/builder/pipeline';
import type { OnboardingAnswers } from '@/core/builder/questionnaire';
import { runFullProjectBuild } from '@/core/orchestrator';
import { query } from '@/infra/db';

type OnboardingMode = 'legacy' | 'modular';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const RL_MAX = 10;
const RL_WINDOW = 60;

function extractHtml(text: string): string {
  const m = text.match(/```html\n([\s\S]*?)```/);
  return m?.[1]?.trim() || '';
}

/**
 * POST /api/onboarding
 *
 * Body: { answers: OnboardingAnswers }
 *
 * Fluxo:
 *  1. Classifica respostas → template + blocos + vars (heurístico, sem LLM).
 *  2. Compõe prompt determinístico a partir do template selecionado.
 *  3. Chama Ollama (Gemma 4) UMA vez para gerar HTML do scaffold.
 *  4. Persiste projeto + html.
 *  5. Retorna { project_id, html, classifier }.
 */
export async function POST(req: NextRequest) {
  const startedAt = Date.now();

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const rl = await rateLimit(`onboarding:user:${user.id}`, RL_MAX, RL_WINDOW);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas requisições. Tente novamente em ${rl.resetIn}s.` },
      { status: 429, headers: rateLimitHeaders(rl) },
    );
  }
  if (user.credits <= 0) {
    return NextResponse.json({ error: 'Créditos esgotados.' }, { status: 402 });
  }

  let projectId: number | null = null;
  let usedModel: string | null = null;
  let promptChars = 0;
  let responseChars = 0;
  let tokens: number | null = null;

  try {
    const body = await req.json().catch(() => ({}));
    const answers = (body?.answers ?? {}) as OnboardingAnswers;
    const mode: OnboardingMode = body?.mode === 'modular' ? 'modular' : 'legacy';

    if (!answers.project_type) {
      return NextResponse.json(
        { error: 'project_type é obrigatório' },
        { status: 400, headers: rateLimitHeaders(rl) },
      );
    }

    // -------------------------------------------------------------
    // Modo modular (Fase 10): pipeline determinístico, sem LLM.
    // -------------------------------------------------------------
    if (mode === 'modular') {
      const projectName = answers.name?.trim() || 'Novo App';
      try {
        const out = await runFullProjectBuild({
          userId: user.id,
          projectName,
          answers,
        });
        await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);
        await logLlmCall({
          userId: user.id,
          projectId: out.projectId,
          model: 'builder:modular',
          promptChars: 0,
          responseChars: 0,
          tokens: null,
          latencyMs: Date.now() - startedAt,
          status: 'ok',
          flags: [],
          error: null,
        });
        return NextResponse.json(
          {
            mode: 'modular' as const,
            project_id: out.projectId,
            slug: out.slug,
            files: out.files,
            errors: out.errors,
            classifier: classify(answers),
          },
          { headers: rateLimitHeaders(rl) },
        );
      } catch (err: any) {
        await logLlmCall({
          userId: user.id,
          projectId: null,
          model: 'builder:modular',
          promptChars: 0,
          responseChars: 0,
          tokens: null,
          latencyMs: Date.now() - startedAt,
          status: 'error',
          flags: [],
          error: String(err?.message || err),
        });
        return NextResponse.json(
          { error: 'Não foi possível montar o projeto modular agora.' },
          { status: 500, headers: rateLimitHeaders(rl) },
        );
      }
    }

    // 1) classifica
    const classifier = classify(answers);
    // 2) compõe prompt
    const userPrompt = buildPromptFromClassifier(classifier);
    promptChars = userPrompt.length;

    const projectName = answers.name?.trim() || 'Novo App';
    const proj = await createProject(user.id, projectName);
    projectId = proj.id;
    await saveBuilderMeta(projectId, {
      templateId: classifier.templateId,
      blocks: classifier.blocks,
      schema: classifier.schema,
    });
    await appendMessage(projectId, 'user', userPrompt);

    // 3) chama LLM
    let reply = '';
    try {
      const out = await ollamaChatCompletion({
        model: OLLAMA_MODEL,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT_BUILDER },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.5,
        max_tokens: 4000,
      });
      reply = out.content;
      tokens = out.total_tokens;
      usedModel = `ollama:${OLLAMA_MODEL}`;
    } catch (err: any) {
      await logLlmCall({
        userId: user.id,
        projectId,
        model: usedModel,
        promptChars,
        responseChars,
        tokens,
        latencyMs: Date.now() - startedAt,
        status: 'error',
        flags: [],
        error: `ollama_unavailable: ${String(err?.message || err)}`,
      });
      return NextResponse.json(
        {
          error:
            'Modelo indisponível no momento. Verifique OLLAMA_BASE_URL/OLLAMA_API_KEY.',
        },
        { status: 503, headers: rateLimitHeaders(rl) },
      );
    }

    const safe = guardOutput(reply);
    reply = safe.text;
    responseChars = reply.length;
    const html = extractHtml(reply);

    await appendMessage(projectId, 'assistant', reply, tokens ?? undefined);
    if (html) await saveHtml(projectId, html);

    await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);

    await logLlmCall({
      userId: user.id,
      projectId,
      model: usedModel,
      promptChars,
      responseChars,
      tokens,
      latencyMs: Date.now() - startedAt,
      status: 'ok',
      flags: Array.from(safe.flags),
      error: null,
    });

    return NextResponse.json(
      {
        project_id: projectId,
        html,
        classifier,
        reply,
        model: usedModel,
      },
      { headers: rateLimitHeaders(rl) },
    );
  } catch (e: any) {
    console.error('[api/onboarding]', e);
    await logLlmCall({
      userId: user.id,
      projectId,
      model: usedModel,
      promptChars,
      responseChars,
      tokens,
      latencyMs: Date.now() - startedAt,
      status: 'error',
      flags: [],
      error: String(e?.message || e),
    });
    return NextResponse.json(
      { error: 'Não foi possível gerar o app agora.' },
      { status: 500, headers: rateLimitHeaders(rl) },
    );
  }
}
