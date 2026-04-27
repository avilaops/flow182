import { NextRequest, NextResponse } from 'next/server';
import { SYSTEM_PROMPT_BUILDER } from '@/lib/groq';
import { DEFAULT_MODEL_ID, OLLAMA_MODEL, ollamaChatCompletion } from '@/lib/ollama';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';
import {
  appendMessage,
  createProject,
  getProject,
  saveHtml,
  updateProject,
} from '@/lib/projects';
import { guardInput, guardOutput, type GuardFlag } from '@/lib/llm-guard';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import { logLlmCall } from '@/lib/llm-log';
import { renderBlocksForPrompt } from '@/lib/builder/blocks';
import { getTemplate } from '@/lib/builder/templates';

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
  const startedAt = Date.now();
  const flags = new Set<GuardFlag>();
  let projectId: number | null = null;
  let usedModel: string | null = null;
  let promptChars = 0;
  let responseChars = 0;
  let tokens: number | null = null;

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  // Rate limit BEFORE doing any expensive work.
  const rl = await rateLimit(`build:user:${user.id}`, RL_MAX, RL_WINDOW);
  if (!rl.ok) {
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
    return NextResponse.json({ error: 'Créditos esgotados. Faça upgrade.' }, { status: 402 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { messages, model, project_id } = body || {};

    // ---- Input guard ---------------------------------------------------
    const guarded = guardInput(messages);
    if (!guarded.ok) {
      guarded.flags.forEach(f => flags.add(f));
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
    guarded.flags.forEach(f => flags.add(f));
    promptChars = guarded.promptChars;

    const lastUser = [...guarded.messages].reverse().find(m => m.role === 'user')!;
    // Política single-model: ignoramos qualquer `model` enviado pelo cliente.
    // Toda chamada de LLM passa pelo Ollama local com o modelo configurado
    // em `OLLAMA_MODEL` (ver src/lib/ollama.ts e .env).
    void model;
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
    // When refining an existing project that was created via /onboarding,
    // remind the model of the original contract so it doesn't drift.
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

    let reply: string;

    try {
      const out = await ollamaChatCompletion({
        model: OLLAMA_MODEL,
        messages: baseMessages,
        temperature: 0.6,
        max_tokens: 4000,
      });
      reply = out.content;
      tokens = out.total_tokens;
    } catch (err: any) {
      console.error('[api/build] Ollama call failed:', err?.message || err);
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

    // ---- Output guard --------------------------------------------------
    const safe = guardOutput(reply);
    safe.flags.forEach(f => flags.add(f));
    reply = safe.text;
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
    console.error('[api/build]', e);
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
