import { NextRequest, NextResponse } from 'next/server';
import { groq, DEFAULT_MODEL, SYSTEM_PROMPT_BUILDER } from '@/lib/groq';
import { isOllamaModel, ollamaChatCompletion } from '@/lib/ollama';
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
    const requestedModel = typeof model === 'string' && model.trim() ? model.trim() : DEFAULT_MODEL;
    usedModel = requestedModel;

    // ---- Project resolution -------------------------------------------
    if (typeof project_id === 'number' && Number.isFinite(project_id)) {
      const proj = await getProject(user.id, project_id);
      if (proj) projectId = proj.id;
    }
    if (!projectId) {
      const name = deriveProjectName(lastUser.content);
      const proj = await createProject(user.id, name);
      projectId = proj.id;
    }

    await appendMessage(projectId, 'user', lastUser.content);

    // ---- LLM call ------------------------------------------------------
    const compact = compactHistory(
      guarded.messages.filter((m) => m.role !== 'system') as Array<{
        role: 'user' | 'assistant';
        content: string;
      }>
    );
    const baseMessages = [
      { role: 'system' as const, content: SYSTEM_PROMPT_BUILDER },
      ...compact,
    ];

    let reply: string;

    const callOllama = async (m: string) => {
      const out = await ollamaChatCompletion({
        model: m,
        messages: baseMessages,
        temperature: 0.6,
        max_tokens: 4000,
      });
      return { content: out.content, tokens: out.total_tokens };
    };

    if (isOllamaModel(requestedModel)) {
      const out = await callOllama(requestedModel);
      reply = out.content;
      tokens = out.tokens;
    } else {
      try {
        const completion = await groq.chat.completions.create({
          model: requestedModel,
          messages: baseMessages,
          temperature: 0.6,
          max_tokens: 4000,
        });
        reply = completion.choices[0]?.message?.content || '';
        tokens = (completion as any)?.usage?.total_tokens ?? null;
      } catch (err: any) {
        const status = err?.status ?? err?.response?.status;
        const msg = String(err?.message || '');
        const isRateLimit =
          status === 413 || status === 429 || status === 400 ||
          /Request too large|rate.?limit|TPM|max_tokens|context_window|terms acceptance/i.test(msg);
        if (!isRateLimit) throw err;
        const fallbackModel = 'ollama:gemma2:2b';
        const out = await callOllama(fallbackModel);
        reply =
          `> ⚠️ Limite de tokens do Groq atingido para \`${requestedModel}\`. ` +
          `Resposta gerada pelo modelo local **Gemma 2 2B** (Ollama).\n\n` +
          out.content;
        tokens = out.tokens;
        usedModel = fallbackModel;
      }
    }

    // ---- Output guard --------------------------------------------------
    const safe = guardOutput(reply);
    safe.flags.forEach(f => flags.add(f));
    reply = safe.text;
    responseChars = reply.length;

    const html = extractHtml(reply);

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
