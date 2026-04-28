import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { query } from '@/infra/db';
import { getProject, saveHtml, appendMessage } from '@/modules/projects';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';
import { SYSTEM_PROMPT_BUILDER } from '@/core/ai/groq';
import { DEFAULT_MODEL_ID } from '@/core/ai/ollama';
import { getPlatform } from '@/platform';
import { guardOutput, type GuardFlag } from '@/core/ai/llm-guard';
import { logLlmCall } from '@/core/ai/llm-log';
import { extractHtml } from '@/core/ai/extract';
import { getTemplate } from '@/core/builder/templates';
import { composePrompt } from '@/core/builder/pipeline';
import type { BlockId } from '@/core/builder/blocks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const RL_MAX = 10;
const RL_WINDOW = 60;

function parseId(s: string): number | null {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const startedAt = Date.now();
  const flags = new Set<GuardFlag>();
  let promptChars = 0;
  let responseChars = 0;
  let tokens: number | null = null;

  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });

  const rl = await rateLimit(`rebuild:user:${user.id}`, RL_MAX, RL_WINDOW);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas regenerações. Tente em ${rl.resetIn}s.` },
      { status: 429, headers: rateLimitHeaders(rl) },
    );
  }

  if (user.credits <= 0) {
    return NextResponse.json({ error: 'Créditos esgotados. Faça upgrade.' }, { status: 402 });
  }

  const project = await getProject(user.id, id);
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const tplId = project.template_id;
  const blocks = (Array.isArray(project.blocks_json) ? project.blocks_json : []) as BlockId[];
  if (!tplId || !blocks.length) {
    return NextResponse.json(
      { error: 'Projeto sem contrato (template/blocos). Edite na aba Modelo de dados antes de regenerar.' },
      { status: 400, headers: rateLimitHeaders(rl) },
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

  let reply: string;
  try {
    const out = await getPlatform().complete({
      messages: baseMessages,
      temperature: 0.6,
      maxTokens: 8000,
      capability: 'quality',
      task: 'projects.rebuild',
    });
    reply = out.content;
    tokens = out.totalTokens;
  } catch (err: any) {
    console.error('[api/rebuild] platform.complete failed:', err?.message || err);
    await logLlmCall({
      userId: user.id, projectId: id, model: DEFAULT_MODEL_ID,
      promptChars, responseChars, tokens,
      latencyMs: Date.now() - startedAt,
      status: 'error', flags: Array.from(flags),
      error: `ollama_unavailable: ${String(err?.message || err)}`,
    });
    return NextResponse.json(
      { error: 'Modelo indisponível agora. Tente novamente em instantes.' },
      { status: 503, headers: rateLimitHeaders(rl) },
    );
  }

  const safe = guardOutput(reply);
  safe.flags.forEach((f) => flags.add(f));
  reply = safe.text;
  responseChars = reply.length;

  const html = extractHtml(reply);
  await appendMessage(id, 'assistant', reply, tokens ?? undefined);
  if (html) await saveHtml(id, html);

  // Cobrança justa: só debita quando gerou HTML real (resposta truncada
  // ou não-HTML cai aqui com html === ''). Ver docs/qa/AUDITORIA.md.
  if (html) {
    await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);
  }

  await logLlmCall({
    userId: user.id, projectId: id, model: DEFAULT_MODEL_ID,
    promptChars, responseChars, tokens,
    latencyMs: Date.now() - startedAt,
    status: 'ok', flags: Array.from(flags),
    error: null,
  });

  return NextResponse.json(
    { project_id: id, html, reply },
    { headers: rateLimitHeaders(rl) },
  );
}
