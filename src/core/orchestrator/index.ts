/**
 * Orchestrator — cérebro central da plataforma.
 *
 * Responsabilidade: receber input do usuário e orquestrar a pipeline
 * (classificar → escolher template → montar blocos → gerar schema →
 *  chamar engine → persistir → logar). NUNCA decide stack nem inventa
 * libs: apenas conecta peças existentes em /core, /engines e /modules.
 */

import { NextRequest, NextResponse } from 'next/server';

import { SYSTEM_PROMPT_BUILDER } from '@/core/ai/groq';
import { OLLAMA_MODEL, DEFAULT_MODEL_ID } from '@/core/ai/ollama';
import { guardInput, guardOutput, type GuardFlag } from '@/core/ai/llm-guard';
import { logLlmCall } from '@/core/ai/llm-log';
import { renderBlocksForPrompt } from '@/core/builder/blocks';
import { getTemplate } from '@/core/builder/templates';
import { classify, buildProjectTreeFromClassifier } from '@/core/builder/pipeline';
import type { OnboardingAnswers } from '@/core/builder/questionnaire';
import { executeAction } from '@/core/mcp';

import { getSessionUser } from '@/modules/auth';
import {
  appendMessage,
  createProject,
  getProject,
  saveHtml,
  updateProject,
} from '@/modules/projects';
import { trackEvent } from '@/modules/analytics';
import { PLAN_CREDITS } from '@/modules/billing/plans';
import { buildCacheKey, getCachedReply, setCachedReply } from '@/core/ai/cache';

import { query } from '@/infra/db';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';

import { getEngine } from '@/engines';
import type { EngineKind } from '@/engines';
import { retrieve, renderRagContext } from '@/core/rag';

const RL_MAX = 30;
const RL_WINDOW = 60;

function compactHistory(messages: { role: 'user' | 'assistant'; content: string }[]) {
  const roles = messages.map((m) => m.role);
  const lastUserIdx = roles.lastIndexOf('user');
  if (lastUserIdx < 0) return [];
  const out: { role: 'user' | 'assistant'; content: string }[] = [];
  if (lastUserIdx >= 2) {
    const prevUser = messages[lastUserIdx - 2];
    const prevAssistant = messages[lastUserIdx - 1];
    if (prevUser?.role === 'user') {
      out.push({ role: 'user', content: prevUser.content.slice(0, 400) });
    }
    if (prevAssistant?.role === 'assistant') {
      let c = prevAssistant.content;
      c = c.replace(/```html\n[\s\S]*?```/g, '[HTML gerado anteriormente]');
      c = c.replace(/❌\s*\d+\s*\{[\s\S]*?\}/g, '[erro anterior]');
      out.push({ role: 'assistant', content: c.slice(0, 600) });
    }
  }
  const lastUser = messages[lastUserIdx];
  out.push({ role: 'user', content: lastUser.content.slice(0, 1500) });
  return out;
}

function deriveProjectName(prompt: string): string {
  const cleaned = prompt.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!cleaned) return 'Novo App';
  const trimmed = cleaned.replace(/[.!?]+$/g, '');
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Roda uma iteração de build (chat de refinamento) — usado por /api/build.
 * Encapsula toda a pipeline: rate-limit, guard de input, contexto do projeto,
 * chamada ao engine, guard de output, persistência e logging.
 */
export async function runBuildIteration(req: NextRequest): Promise<Response> {
  const startedAt = Date.now();
  const flags = new Set<GuardFlag>();
  let projectId: number | null = null;
  let usedModel: string | null = null;
  let promptChars = 0;
  let responseChars = 0;
  let tokens: number | null = null;

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const rl = await rateLimit(`build:user:${user.id}`, RL_MAX, RL_WINDOW);
  if (!rl.ok) {
    trackEvent('build_rate_limited', { userId: user.id, props: { resetIn: rl.resetIn } });
    await logLlmCall({
      userId: user.id, projectId: null, model: null,
      promptChars: 0, responseChars: 0, tokens: null,
      latencyMs: Date.now() - startedAt,
      status: 'rate_limited',
      flags: [], error: null,
    });
    return NextResponse.json(
      { error: `Muitas requisições. Tente novamente em ${rl.resetIn}s.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  if (user.credits <= 0) {
    trackEvent('credits_exhausted', { userId: user.id, props: { plan: user.plan } });
    return NextResponse.json({ error: 'Créditos esgotados. Faça upgrade.' }, { status: 402 });
  }

  trackEvent('build_started', { userId: user.id, props: { plan: user.plan } });

  try {
    const body = await req.json().catch(() => ({}));
    const { messages, model, project_id } = body || {};

    // ---- Input guard ---------------------------------------------------
    const guarded = guardInput(messages);
    if (!guarded.ok) {
      guarded.flags.forEach((f) => flags.add(f));
      await logLlmCall({
        userId: user.id, projectId: null, model: null,
        promptChars: 0, responseChars: 0, tokens: null,
        latencyMs: Date.now() - startedAt,
        status: 'rejected', flags: Array.from(flags),
        error: guarded.reason,
      });
      return NextResponse.json(
        { error: guarded.reason },
        { status: 400, headers: rateLimitHeaders(rl) }
      );
    }
    guarded.flags.forEach((f) => flags.add(f));
    promptChars = guarded.promptChars;

    const lastUser = [...guarded.messages].reverse().find((m) => m.role === 'user')!;
    void model; // single-model lock-in
    usedModel = DEFAULT_MODEL_ID;

    // ---- Project resolution -------------------------------------------
    let existingProject: Awaited<ReturnType<typeof getProject>> | null = null;
    if (typeof project_id === 'number' && Number.isFinite(project_id)) {
      const proj = await getProject(user.id, project_id);
      if (proj) {
        projectId = proj.id;
        existingProject = proj;
      }
    }
    if (!projectId) {
      const name = deriveProjectName(lastUser.content);
      const proj = await createProject(user.id, name);
      projectId = proj.id;
    }

    await appendMessage(projectId, 'user', lastUser.content);

    // ---- Builder meta context (template/blocks/schema) -----------------
    let builderContextMsg: string | null = null;
    let templateId: string | null = null;
    let blockIds: string[] = [];
    let schemaSql: string | null = null;
    if (existingProject) {
      templateId = existingProject.template_id ?? null;
      blockIds = Array.isArray(existingProject.blocks_json)
        ? (existingProject.blocks_json as string[])
        : [];
      const schema = existingProject.schema_json as { sql?: string } | null;
      schemaSql = schema?.sql ?? null;
      const parts: string[] = [];
      if (templateId) {
        const tpl = getTemplate(templateId);
        if (tpl) parts.push(`Template fixo: **${tpl.name}** (${tpl.id}).`);
      }
      if (blockIds.length) {
        const rendered = renderBlocksForPrompt(blockIds);
        if (rendered) parts.push(`Blocos obrigatórios (reuse, não reescreva):\n${rendered}`);
      }
      if (schemaSql && schemaSql.trim()) {
        parts.push(
          `Modelo de dados (CREATE TABLE pré-acordado, mantenha mesmas colunas/nomes):\n\`\`\`sql\n${schemaSql.trim()}\n\`\`\``
        );
      }
      if (parts.length) {
        builderContextMsg = `CONTEXTO DO PROJETO (não invente novo stack, mantenha contrato):\n\n${parts.join('\n\n')}`;
      }
    }

    // ---- Engine call (web) ---------------------------------------------
    const compact = compactHistory(
      guarded.messages.filter((m) => m.role !== 'system') as Array<{
        role: 'user' | 'assistant';
        content: string;
      }>
    );

    // RAG: recupera templates/blocos/arquivos similares ao último turno do
    // usuário e injeta como system message extra. Modo lexical (sem
    // embeddings) — trocar por searchSemantic quando pgvector subir.
    let ragContextMsg: string | null = null;
    try {
      const ragDocs = await retrieve({
        text: lastUser.content,
        sources: existingProject ? ['template', 'block', 'project_file'] : ['template', 'block'],
        topK: 4,
        userId: user.id,
        projectId: projectId,
      });
      ragContextMsg = renderRagContext(ragDocs);
    } catch (e: any) {
      // RAG é best-effort; se falhar, segue sem contexto recuperado.
      console.warn('[orchestrator] rag retrieval failed:', e?.message || e);
    }

    const baseMessages = [
      { role: 'system' as const, content: SYSTEM_PROMPT_BUILDER },
      ...(builderContextMsg ? [{ role: 'system' as const, content: builderContextMsg }] : []),
      ...(ragContextMsg ? [{ role: 'system' as const, content: ragContextMsg }] : []),
      ...compact,
    ];

    const engine = getEngine('web');
    let reply = '';
    let html = '';
    let cacheHit = false;

    // Try cache first (only when no project history yet — first generation is the
    // most repeated path: same template + same block + similar prompt = same output).
    const cacheable = !existingProject;
    const cacheKey = cacheable
      ? buildCacheKey({
          model: usedModel,
          messages: baseMessages,
          templateId,
          blockIds,
          schemaSql,
        })
      : null;

    if (cacheKey) {
      const cached = await getCachedReply(cacheKey);
      if (cached) {
        cacheHit = true;
        reply = cached.reply;
        html = cached.artifact || '';
        tokens = cached.tokens ?? 0;
        trackEvent('llm_cache_hit', {
          userId: user.id,
          props: { model: usedModel, hitCount: cached.hitCount },
        });
      }
    }

    if (!cacheHit) {
      try {
        const out = await engine.generateProject({
          messages: baseMessages,
          templateId,
          blockIds,
          schemaSql,
        });
        reply = out.reply;
        html = out.artifact;
        tokens = out.tokens;
        if (cacheKey) {
          await setCachedReply(cacheKey, {
            model: usedModel,
            reply,
            artifact: html,
            tokens,
          });
        }
      } catch (err: any) {
        console.error('[orchestrator] engine call failed:', err?.message || err);
        await logLlmCall({
          userId: user.id, projectId, model: usedModel,
          promptChars, responseChars, tokens,
          latencyMs: Date.now() - startedAt,
          status: 'error', flags: Array.from(flags),
          error: `ollama_unavailable: ${String(err?.message || err)}`,
        });
        return NextResponse.json(
          {
            error:
              'O modelo local (Ollama) não está disponível no momento. ' +
              'Verifique se o serviço Ollama está rodando e o modelo ' +
              `\`${OLLAMA_MODEL}\` foi baixado (\`ollama pull ${OLLAMA_MODEL}\`).`,
          },
          { status: 503, headers: rateLimitHeaders(rl) }
        );
      }
    }

    // ---- Output guard --------------------------------------------------
    const safe = guardOutput(reply);
    safe.flags.forEach((f) => flags.add(f));
    reply = safe.text;
    responseChars = reply.length;

    await appendMessage(projectId, 'assistant', reply, tokens ?? undefined);
    if (html) {
      await saveHtml(projectId, html);
      const proj = await getProject(user.id, projectId);
      if (proj && (proj.name === 'Novo App' || !proj.name)) {
        const refined = deriveProjectName(lastUser.content);
        if (refined && refined !== proj.name) {
          await updateProject(user.id, projectId, { name: refined });
        }
      }
    }

    // Cobrança justa: só debita se gerou conteúdo real e não veio do cache.
    // - html === '' indica truncamento ou formato inválido (LLM falhou de fato)
    // - cacheHit === true significa que não consumimos recurso (Ollama não foi chamado)
    // Ver docs/qa/AUDITORIA-R2.md §4 e fase-08-backlog itens #1, #17.
    const shouldCharge = html.length > 0 && !cacheHit;
    if (shouldCharge) {
      await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);
    }

    // Funnel: low-credit warning at 80% used (one event per crossing)
    const planTotal = PLAN_CREDITS[user.plan] ?? 50;
    const charged = shouldCharge ? 1 : 0;
    const remainingAfter = Math.max(0, (user.credits ?? 0) - charged);
    const beforePct = ((user.credits ?? 0) / planTotal) * 100;
    const afterPct = (remainingAfter / planTotal) * 100;
    if (beforePct > 20 && afterPct <= 20 && remainingAfter > 0) {
      trackEvent('credits_low', { userId: user.id, props: { plan: user.plan, remaining: remainingAfter } });
    }

    trackEvent('build_completed', {
      userId: user.id,
      props: { plan: user.plan, projectId, tokens, latencyMs: Date.now() - startedAt },
    });

    await logLlmCall({
      userId: user.id, projectId, model: usedModel,
      promptChars, responseChars, tokens,
      latencyMs: Date.now() - startedAt,
      status: 'ok', flags: Array.from(flags),
      error: null,
    });

    return NextResponse.json(
      { reply, project_id: projectId, html, model: usedModel },
      { headers: rateLimitHeaders(rl) }
    );
  } catch (e: any) {
    console.error('[orchestrator]', e);
    trackEvent('build_failed', { userId: user.id, props: { error: String(e?.message || e).slice(0, 200) } });
    await logLlmCall({
      userId: user.id, projectId, model: usedModel,
      promptChars, responseChars, tokens,
      latencyMs: Date.now() - startedAt,
      status: 'error', flags: Array.from(flags),
      error: String(e?.message || e),
    });
    return NextResponse.json(
      { error: 'Não foi possível gerar a resposta agora. Tente novamente.' },
      { status: 500, headers: rateLimitHeaders(rl) }
    );
  }
}

/**
 * `buildApp` — entrypoint canônico para construção from-scratch (onboarding).
 *
 * Hoje a pipeline de "criar app do zero" vive em /api/onboarding (que já usa
 * `classify` + `composePrompt` de `core/builder/pipeline`). Este export é o
 * gancho público a ser usado por novos endpoints / clientes do orchestrator.
 * Deixamos como passthrough para `runBuildIteration` enquanto a unificação
 * com onboarding não é feita — assim quem importar `buildApp` já está
 * acoplado ao contrato certo.
 */
export async function buildApp(req: NextRequest): Promise<Response> {
  return runBuildIteration(req);
}

// ============================================================================
// runFullProjectBuild — pipeline canônico Fase 04 (cérebro central).
//
// Cada etapa é função nomeada e logada. Falha de qualquer etapa "core"
// (steps 1–3) aborta; falhas em file.create (step 4) são best-effort e
// devolvidas como `errors[]` para o caller decidir.
// ============================================================================

import type { ClassifierResult } from '@/core/builder/pipeline';
import type { ProjectTree } from '@/core/builder/types';

function logStep(step: string, data?: unknown) {
  console.log(`[orchestrator:${step}]`, data ?? '');
}

/**
 * Erro estruturado para o pipeline modular. Identifica em qual step a
 * execução quebrou — o caller (api/onboarding) usa isso para devolver
 * `{error, step, code}` ao usuário em vez do genérico "não foi possível
 * montar o projeto modular agora".
 *
 * Ver docs/qa/AUDITORIA.md §Fase 01 F7 / fase-08 backlog #5.
 */
export class BuildStepError extends Error {
  readonly step: string;
  readonly cause: unknown;
  constructor(step: string, cause: unknown) {
    const causeMsg =
      cause instanceof Error ? cause.message : String(cause ?? '');
    super(`[step=${step}] ${causeMsg}`);
    this.name = 'BuildStepError';
    this.step = step;
    this.cause = cause;
  }
}

async function runStep<T>(step: string, fn: () => Promise<T> | T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof BuildStepError) throw err;
    throw new BuildStepError(step, err);
  }
}

/** Step 1: classifica a intenção do usuário (template + blocos + schema). */
function classifyIntent(answers: OnboardingAnswers): ClassifierResult {
  const c = classify(answers);
  logStep('classify', {
    templateId: c.templateId,
    blocks: c.blocks,
    tables: c.schema.tables.length,
  });
  return c;
}

/** Step 2: recupera contexto RAG (regras + templates/blocos relacionados). */
async function retrieveContextStep(answers: OnboardingAnswers, userId: number) {
  const text = [
    answers.goal,
    answers.project_type,
    answers.design,
    answers.data_domain,
    ...(answers.features ?? []),
  ]
    .filter(Boolean)
    .join(' ');
  if (!text.trim()) {
    logStep('rag', { skipped: true });
    return [];
  }
  const docs = await retrieve({ text, topK: 5, userId });
  logStep('rag', {
    hits: docs.length,
    sources: docs.map((d) => d.source),
  });
  return docs;
}

/** Step 3: resolve a engine alvo (default 'web'). */
function selectEngine(kind?: EngineKind) {
  const engine = getEngine(kind ?? 'web');
  logStep('select-engine', { kind: engine.kind });
  return engine;
}

/** Step 3: cria a row em `projects` via MCP (audit trail). */
async function createProjectStep(
  userId: number,
  name: string,
  description: string | null
): Promise<{ projectId: number; slug: string }> {
  const r = await executeAction({
    type: 'project.create',
    userId,
    payload: { name, description },
  });
  if (!r.ok) throw new Error(`project.create failed: ${r.error}`);
  const out = { projectId: Number(r.data.projectId), slug: String(r.data.slug) };
  logStep('project.create', out);
  return out;
}

/** Step 4: materializa a árvore de arquivos a partir do ClassifierResult. */
function generateFilesStep(c: ClassifierResult): ProjectTree {
  const tree = buildProjectTreeFromClassifier(c);
  logStep('generate-files', { count: tree.files.length });
  return tree;
}

/** Step 5: persiste cada arquivo via MCP file.create (best-effort). */
async function persistFilesStep(
  userId: number,
  projectId: number,
  tree: ProjectTree
): Promise<string[]> {
  const errors: string[] = [];
  for (const f of tree.files) {
    const r = await executeAction({
      type: 'file.create',
      userId,
      projectId,
      payload: { path: f.path, content: f.content, language: f.language ?? null },
    });
    if (!r.ok) errors.push(`${f.path}: ${r.error}`);
  }
  logStep('persist-files', { ok: tree.files.length - errors.length, failed: errors.length });
  return errors;
}

/** Step 6: persiste metadata do builder na row do projeto. */
async function persistMetadataStep(
  projectId: number,
  c: ClassifierResult
): Promise<void> {
  await query(
    `UPDATE projects
        SET template_id = $2,
            blocks_json = $3::jsonb,
            schema_json = $4::jsonb
      WHERE id = $1`,
    [
      projectId,
      c.templateId,
      JSON.stringify(c.blocks),
      JSON.stringify({ sql: c.schema.sql, tables: c.schema.tables }),
    ]
  );
  logStep('persist-metadata', { projectId, templateId: c.templateId });
}

export async function runFullProjectBuild(input: {
  userId: number;
  projectName: string;
  description?: string | null;
  answers: OnboardingAnswers;
  engineKind?: EngineKind;
}): Promise<{ projectId: number; slug: string; files: number; errors: string[] }> {
  logStep('start', { userId: input.userId, name: input.projectName });

  const c = await runStep('classify', () => classifyIntent(input.answers));
  await runStep('rag', () => retrieveContextStep(input.answers, input.userId));
  await runStep('select-engine', () => selectEngine(input.engineKind));

  const { projectId, slug } = await runStep('project.create', () =>
    createProjectStep(input.userId, input.projectName, input.description ?? null)
  );

  const tree = await runStep('generate-files', () => generateFilesStep(c));
  const errors = await runStep('persist-files', () =>
    persistFilesStep(input.userId, projectId, tree)
  );
  await runStep('persist-metadata', () => persistMetadataStep(projectId, c));

  logStep('done', { projectId, files: tree.files.length, errors: errors.length });
  return { projectId, slug, files: tree.files.length, errors };
}
