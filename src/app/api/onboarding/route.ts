import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { getPlatform } from '@/platform';
import { SYSTEM_PROMPT_BUILDER } from '@/core/ai/groq';
import { appendMessage, createProject, saveBuilderMeta, saveHtml } from '@/modules/projects';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';
import { logLlmCall } from '@/core/ai/llm-log';
import { guardOutput } from '@/core/ai/llm-guard';
import { classify, buildPromptFromClassifier } from '@/core/builder/pipeline';
import type { OnboardingAnswers } from '@/core/builder/questionnaire';
import { runFullProjectBuild } from '@/core/orchestrator';
import { extractHtml } from '@/core/ai/extract';
import { query } from '@/infra/db';

type OnboardingMode = 'legacy' | 'modular';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const RL_MAX = 10;
const RL_WINDOW = 60;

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
        // Erro estruturado: BuildStepError indica em qual step do pipeline
        // quebrou (classify | rag | project.create | generate-files |
        // persist-files | persist-metadata). Caller expõe ao usuário para
        // permitir retry ou fallback consciente, em vez do genérico antigo.
        const isStepErr =
          err && typeof err === 'object' && 'step' in err &&
          (err as { name?: string }).name === 'BuildStepError';
        const step = isStepErr ? String((err as { step: string }).step) : 'unknown';
        const detail = String(err?.message || err);
        console.error('[api/onboarding][modular]', { step, detail, stack: err?.stack });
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
          error: `modular[${step}]: ${detail}`,
        });
        return NextResponse.json(
          {
            error: 'Não foi possível montar o projeto modular agora.',
            step,
            detail: detail.slice(0, 500),
            hint:
              'Tente novamente em instantes. Se persistir, mude para o modo' +
              ' clássico (desmarque "Modo modular") na última etapa.',
          },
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
    // Hist\u00f3rico de chat: o que o usu\u00e1rio realmente disse (texto livre do
    // questionario) vai como 'user' \u2014 vis\u00edvel no chat. O prompt completo
    // constru\u00eddo pelo classificador vai como 'system' (oculto pela UI que
    // filtra `role === 'user' || 'assistant'` em BuilderClient.tsx:152).
    // Antes: o prompt sint\u00e9tico aparecia como mensagem do usu\u00e1rio.
    // Ver docs/qa/AUDITORIA.md \u00a7Fase 01 F8.
    const userIntent =
      (answers.data_domain?.trim() ||
        answers.name?.trim() ||
        `Construir um ${classifier.templateId}`).slice(0, 1000);
    await appendMessage(projectId, 'user', userIntent);
    await appendMessage(projectId, 'system', userPrompt);

    // 3) chama LLM
    let reply = '';
    try {
      const out = await getPlatform().complete({
        messages: [
          { role: 'system', content: SYSTEM_PROMPT_BUILDER },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.5,
        maxTokens: 8000,
        capability: 'quality',
        task: 'onboarding.firstApp',
      });
      reply = out.content;
      tokens = out.totalTokens;
      usedModel = out.modelUsed;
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

    // Cobrança justa: só debita quando gerou HTML real. Resposta truncada
    // (maxTokens excedido, fence ` ``` ` faltando) cai aqui com html === ''.
    // Ver docs/qa/AUDITORIA.md §Fase 01 F10 / fase-08 backlog #1.
    if (html) {
      await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);
    }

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
