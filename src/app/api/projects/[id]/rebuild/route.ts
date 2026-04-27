import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';
import {
  getProjectOrThrow,
  saveHtml,
  appendMessage,
} from '@/lib/services/projectService';
import { runChatCompletion, logCall, MODEL_ID } from '@/lib/services/llmService';
import { BaseAppError, UpstreamError } from '@/lib/errors';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import { SYSTEM_PROMPT_BUILDER } from '@/lib/builder/system-prompt';
import { composePrompt } from '@/lib/builder/pipeline';
import { getTemplate } from '@/lib/builder/templates';
import type { BlockId } from '@/lib/builder/blocks';
import {
  apiOkLegacy,
  apiUnauthenticated,
  apiFail,
  apiFromAppError,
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

function parseId(s: string): number | null {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  return withObservability(req, async (tag) => {
  const startedAt = Date.now();
  let promptChars = 0;
  let responseChars = 0;
  let tokens: number | null = null;

  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  tag.userId = user.id;

  const id = parseId(params.id);
  if (!id) return apiFail('bad id', 400, { code: 'BAD_REQUEST' });

  const rl = await rateLimit(`rebuild:user:${user.id}`, RL_MAX, RL_WINDOW);
  if (!rl.ok) {
    return apiFail(
      `Muitas regenerações. Tente em ${rl.resetIn}s.`,
      429,
      { code: 'RATE_LIMITED', headers: rateLimitHeaders(rl) },
    );
  }

  if (user.credits <= 0) {
    return apiFail('Créditos esgotados. Faça upgrade.', 402, { code: 'NO_CREDITS' });
  }

  let project;
  try {
    project = await getProjectOrThrow(user.id, id);
  } catch (e) {
    if (e instanceof BaseAppError) return apiFromAppError(e, rateLimitHeaders(rl));
    throw e;
  }

  const tplId = project.template_id;
  const blocks = (Array.isArray(project.blocks_json) ? project.blocks_json : []) as BlockId[];
  if (!tplId || !blocks.length) {
    return apiFail(
      'Projeto sem contrato (template/blocos). Edite na aba Modelo de dados antes de regenerar.',
      400,
      { code: 'VALIDATION', headers: rateLimitHeaders(rl) },
    );
  }

  const tpl = getTemplate(tplId) || getTemplate('saas')!;
  const schema = (project.schema_json && typeof project.schema_json === 'object'
    ? (project.schema_json as { tables?: Array<{ name: string; label: string; columns: Array<{ name: string; type: string }> }> })
    : null);
  const tables = Array.isArray(schema?.tables) ? schema!.tables : [];
  const moduleLabel = tables[0]?.label || 'Registros';

  const vars = {
    name: project.name,
    purpose: project.description || 'gerenciar dados do negócio',
    extra: '',
    module3: moduleLabel,
  };

  const userPrompt = composePrompt(tpl, vars, blocks, tables.length ? { tables } as any : undefined);
  promptChars = userPrompt.length + SYSTEM_PROMPT_BUILDER.length;

  const baseMessages = [
    { role: 'system' as const, content: SYSTEM_PROMPT_BUILDER },
    { role: 'user' as const, content: userPrompt },
  ];

  await appendMessage(id, 'user', `[Regenerar do contrato] template=${tpl.id}, blocos=${blocks.join(',')}`);

  let llm;
  try {
    llm = await runChatCompletion({ messages: baseMessages, temperature: 0.6, maxTokens: 4000 });
  } catch (err: any) {
    const isUpstream = err instanceof UpstreamError;
    console.error('[api/rebuild] LLM failed:', err?.message || err);
    await logCall({
      userId: user.id, projectId: id, model: MODEL_ID,
      promptChars, responseChars, tokens,
      latencyMs: Date.now() - startedAt,
      status: 'error', flags: [],
      error: String(err?.message || err),
    });
    return apiFail(
      isUpstream ? 'Modelo indisponível agora. Tente novamente em instantes.' : 'Falha ao gerar.',
      isUpstream ? 503 : 500,
      { code: isUpstream ? 'UPSTREAM' : 'SERVER_ERROR', headers: rateLimitHeaders(rl) },
    );
  }

  const reply = llm.reply;
  tokens = llm.tokens;
  responseChars = reply.length;

  const html = extractHtml(reply);
  await appendMessage(id, 'assistant', reply, tokens ?? undefined);
  if (html) await saveHtml(id, html, 'rebuild');

  await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);

  await logCall({
    userId: user.id, projectId: id, model: MODEL_ID,
    promptChars, responseChars, tokens,
    latencyMs: Date.now() - startedAt,
    status: 'ok', flags: llm.flags,
    error: null,
  });

  return apiOkLegacy(
    { project_id: id, html, reply },
    { headers: rateLimitHeaders(rl) },
  );
  });
}
