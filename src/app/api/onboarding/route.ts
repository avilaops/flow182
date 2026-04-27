import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  appendMessage,
  createProjectWithSeed,
  saveBuilderMeta,
  saveHtml,
} from '@/lib/services/projectService';
import { runChatCompletion, logCall, MODEL_ID } from '@/lib/services/llmService';
import { UpstreamError } from '@/lib/errors';
import { SYSTEM_PROMPT_BUILDER } from '@/lib/builder/system-prompt';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import { classify, buildPromptFromClassifier } from '@/lib/builder/pipeline';
import type { OnboardingAnswers } from '@/lib/builder/questionnaire';
import { query } from '@/lib/db';
import {
  apiOkLegacy,
  apiUnauthenticated,
  apiFail,
} from '@/lib/api-response';
import { withObservability } from '@/lib/observability';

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
  return withObservability(req, async (tag) => {
  const startedAt = Date.now();

  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  tag.userId = user.id;

  const rl = await rateLimit(`onboarding:user:${user.id}`, RL_MAX, RL_WINDOW);
  if (!rl.ok) {
    return apiFail(
      `Muitas requisições. Tente novamente em ${rl.resetIn}s.`,
      429,
      { code: 'RATE_LIMITED', headers: rateLimitHeaders(rl) },
    );
  }
  if (user.credits <= 0) {
    return apiFail('Créditos esgotados.', 402, { code: 'NO_CREDITS' });
  }

  let projectId: number | null = null;
  let usedModel: string | null = null;
  let promptChars = 0;
  let responseChars = 0;
  let tokens: number | null = null;

  try {
    const body = await req.json().catch(() => ({}));
    const answers = (body?.answers ?? {}) as OnboardingAnswers;

    if (!answers.project_type) {
      return apiFail(
        'project_type é obrigatório',
        400,
        { code: 'VALIDATION', headers: rateLimitHeaders(rl) },
      );
    }

    // 1) classifica
    const classifier = classify(answers);
    // 2) compõe prompt
    const userPrompt = buildPromptFromClassifier(classifier);
    promptChars = userPrompt.length;

    const projectName = answers.name?.trim() || 'Novo App';
    const proj = await createProjectWithSeed(user.id, projectName);
    projectId = proj.id;
    await saveBuilderMeta(projectId, {
      templateId: classifier.templateId,
      blocks: classifier.blocks,
      schema: classifier.schema,
    });
    await appendMessage(projectId, 'user', userPrompt);

    // 3) chama LLM
    let llm;
    try {
      llm = await runChatCompletion({
        messages: [
          { role: 'system', content: SYSTEM_PROMPT_BUILDER },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.5,
        maxTokens: 4000,
      });
      usedModel = MODEL_ID;
    } catch (err: any) {
      const isUpstream = err instanceof UpstreamError;
      await logCall({
        userId: user.id,
        projectId,
        model: usedModel,
        promptChars,
        responseChars,
        tokens,
        latencyMs: Date.now() - startedAt,
        status: 'error',
        flags: [],
        error: String(err?.message || err),
      });
      return apiFail(
        isUpstream
          ? 'Modelo indisponível no momento. Verifique OLLAMA_BASE_URL/OLLAMA_API_KEY.'
          : 'Não foi possível gerar o app agora.',
        isUpstream ? 503 : 500,
        { code: isUpstream ? 'UPSTREAM' : 'SERVER_ERROR', headers: rateLimitHeaders(rl) },
      );
    }

    const reply = llm.reply;
    tokens = llm.tokens;
    responseChars = reply.length;
    const html = extractHtml(reply);

    await appendMessage(projectId, 'assistant', reply, tokens ?? undefined);
    if (html) await saveHtml(projectId, html, 'onboarding');

    await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);

    await logCall({
      userId: user.id,
      projectId,
      model: usedModel,
      promptChars,
      responseChars,
      tokens,
      latencyMs: Date.now() - startedAt,
      status: 'ok',
      flags: llm.flags,
      error: null,
    });

    return apiOkLegacy(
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
    await logCall({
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
    return apiFail(
      'Não foi possível gerar o app agora.',
      500,
      { code: 'SERVER_ERROR', headers: rateLimitHeaders(rl) },
    );
  }
  });
}
