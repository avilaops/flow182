import { NextRequest } from 'next/server';
import { SYSTEM_PROMPT_BUILDER } from '@/lib/builder/system-prompt';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';
import {
  appendMessage,
  createProjectWithSeed,
  getProject,
  saveHtml,
  updateProject,
} from '@/lib/services/projectService';
import {
  runChatCompletion,
  logCall,
  guardInput,
  MODEL_ID,
  MODEL_NAME,
  type GuardFlag,
} from '@/lib/services/llmService';
import { UpstreamError } from '@/lib/errors';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import { renderBlocksForPrompt } from '@/lib/builder/blocks';
import { getTemplate } from '@/lib/builder/templates';
import {
  apiOkLegacy,
  apiUnauthenticated,
  apiFail,
} from '@/lib/api-response';
import { withObservability } from '@/lib/observability';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Rate limit: 30 mensagens por minuto, por usuário.
const RL_MAX = 30;
const RL_WINDOW = 60;

function extractHtml(text: string): string {
  const m = text.match(/```html\n([\s\S]*?)```/);
  return m?.[1]?.trim() || '';
}

function compactHistory(messages: { role: 'user' | 'assistant'; content: string }[]) {
  const roles = messages.map(m => m.role);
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

export async function POST(req: NextRequest) {
  return withObservability(req, async (tag) => {
  const startedAt = Date.now();
  const flags = new Set<GuardFlag>();
  let projectId: number | null = null;
  let usedModel: string | null = null;
  let promptChars = 0;
  let responseChars = 0;
  let tokens: number | null = null;

  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  tag.userId = user.id;

  // Rate limit BEFORE doing any expensive work.
  const rl = await rateLimit(`build:user:${user.id}`, RL_MAX, RL_WINDOW);
  if (!rl.ok) {
    await logCall({
      userId: user.id, projectId: null, model: null,
      promptChars: 0, responseChars: 0, tokens: null,
      latencyMs: Date.now() - startedAt,
      status: 'rate_limited',
      flags: [], error: null,
    });
    return apiFail(
      `Muitas requisições. Tente novamente em ${rl.resetIn}s.`,
      429,
      { code: 'RATE_LIMITED', headers: rateLimitHeaders(rl) },
    );
  }

  if (user.credits <= 0) {
    return apiFail('Créditos esgotados. Faça upgrade.', 402, { code: 'NO_CREDITS' });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { messages, model, project_id } = body || {};

    // ---- Input guard ---------------------------------------------------
    const guarded = guardInput(messages);
    if (!guarded.ok) {
      guarded.flags.forEach(f => flags.add(f));
      await logCall({
        userId: user.id, projectId: null, model: null,
        promptChars: 0, responseChars: 0, tokens: null,
        latencyMs: Date.now() - startedAt,
        status: 'rejected', flags: Array.from(flags),
        error: guarded.reason,
      });
      return apiFail(
        guarded.reason,
        400,
        { code: 'VALIDATION', headers: rateLimitHeaders(rl) },
      );
    }
    guarded.flags.forEach(f => flags.add(f));
    promptChars = guarded.promptChars;

    const lastUser = [...guarded.messages].reverse().find(m => m.role === 'user')!;
    // Política single-model: ignoramos qualquer `model` enviado pelo cliente.
    void model;
    usedModel = MODEL_ID;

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
      const proj = await createProjectWithSeed(user.id, name);
      projectId = proj.id;
    }

    await appendMessage(projectId, 'user', lastUser.content);

    // ---- Builder meta context (template/blocks/schema) -----------------
    let builderContextMsg: string | null = null;
    if (existingProject) {
      const tplId = existingProject.template_id;
      const blocks = Array.isArray(existingProject.blocks_json) ? existingProject.blocks_json : [];
      const schema = existingProject.schema_json as { sql?: string } | null;
      const parts: string[] = [];
      if (tplId) {
        const tpl = getTemplate(tplId);
        if (tpl) parts.push(`Template fixo: **${tpl.name}** (${tpl.id}).`);
      }
      if (blocks.length) {
        const rendered = renderBlocksForPrompt(blocks);
        if (rendered) parts.push(`Blocos obrigatórios (reuse, não reescreva):\n${rendered}`);
      }
      if (schema && typeof schema.sql === 'string' && schema.sql.trim()) {
        parts.push(`Modelo de dados (CREATE TABLE pré-acordado, mantenha mesmas colunas/nomes):\n\`\`\`sql\n${schema.sql.trim()}\n\`\`\``);
      }
      if (parts.length) {
        builderContextMsg = `CONTEXTO DO PROJETO (não invente novo stack, mantenha contrato):\n\n${parts.join('\n\n')}`;
      }
    }

    // ---- LLM call ------------------------------------------------------
    const compact = compactHistory(
      guarded.messages.filter((m) => m.role !== 'system') as Array<{
        role: 'user' | 'assistant';
        content: string;
      }>
    );
    const baseMessages = [
      { role: 'system' as const, content: SYSTEM_PROMPT_BUILDER },
      ...(builderContextMsg ? [{ role: 'system' as const, content: builderContextMsg }] : []),
      ...compact,
    ];

    let llm;
    try {
      llm = await runChatCompletion({ messages: baseMessages, temperature: 0.6, maxTokens: 4000 });
    } catch (err: any) {
      const isUpstream = err instanceof UpstreamError;
      console.error('[api/build] LLM call failed:', err?.message || err);
      await logCall({
        userId: user.id, projectId, model: usedModel,
        promptChars, responseChars, tokens,
        latencyMs: Date.now() - startedAt,
        status: 'error', flags: Array.from(flags),
        error: String(err?.message || err),
      });
      return apiFail(
        isUpstream
          ? `O modelo local (Ollama) não está disponível no momento. Verifique se o serviço Ollama está rodando e o modelo \`${MODEL_NAME}\` foi baixado (\`ollama pull ${MODEL_NAME}\`).`
          : 'Não foi possível gerar a resposta agora. Tente novamente.',
        isUpstream ? 503 : 500,
        { code: isUpstream ? 'UPSTREAM' : 'SERVER_ERROR', headers: rateLimitHeaders(rl) },
      );
    }

    const reply = llm.reply;
    tokens = llm.tokens;
    llm.flags.forEach(f => flags.add(f));
    responseChars = reply.length;

    const html = extractHtml(reply);

    await appendMessage(projectId, 'assistant', reply, tokens ?? undefined);
    if (html) {
      await saveHtml(projectId, html, 'build');
      const proj = await getProject(user.id, projectId);
      if (proj && (proj.name === 'Novo App' || !proj.name)) {
        const refined = deriveProjectName(lastUser.content);
        if (refined && refined !== proj.name) {
          await updateProject(user.id, projectId, { name: refined });
        }
      }
    }

    await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);

    await logCall({
      userId: user.id, projectId, model: usedModel,
      promptChars, responseChars, tokens,
      latencyMs: Date.now() - startedAt,
      status: 'ok', flags: Array.from(flags),
      error: null,
    });

    return apiOkLegacy(
      { reply, project_id: projectId, html, model: usedModel },
      { headers: rateLimitHeaders(rl) },
    );
  } catch (e: any) {
    console.error('[api/build]', e);
    await logCall({
      userId: user.id, projectId, model: usedModel,
      promptChars, responseChars, tokens,
      latencyMs: Date.now() - startedAt,
      status: 'error', flags: Array.from(flags),
      error: String(e?.message || e),
    });
    return apiFail(
      'Não foi possível gerar a resposta agora. Tente novamente.',
      500,
      { code: 'SERVER_ERROR', headers: rateLimitHeaders(rl) },
    );
  }
  });
}
