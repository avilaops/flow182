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

export const runtime = 'nodejs';
export const maxDuration = 60;

function extractHtml(text: string): string {
  const m = text.match(/```html\n([\s\S]*?)```/);
  return m?.[1]?.trim() || '';
}

// Compacta o histórico de forma ultra-agressiva para caber no TPM mais baixo (6000):
// - apenas a mensagem atual do usuário (max 1500 chars)
// - opcionalmente 1 turno anterior, com HTML/erros removidos (max 600 chars)
function compactHistory(messages: any[]) {
  const roles = messages.map((m: any) => m?.role);
  const lastUserIdx = roles.lastIndexOf('user');
  if (lastUserIdx < 0) return [];
  const out: { role: 'user' | 'assistant'; content: string }[] = [];
  if (lastUserIdx >= 2) {
    const prevUser = messages[lastUserIdx - 2];
    const prevAssistant = messages[lastUserIdx - 1];
    if (prevUser?.role === 'user') {
      out.push({ role: 'user', content: String(prevUser.content || '').slice(0, 400) });
    }
    if (prevAssistant?.role === 'assistant') {
      let c = String(prevAssistant.content || '');
      c = c.replace(/```html\n[\s\S]*?```/g, '[HTML gerado anteriormente]');
      c = c.replace(/❌\s*\d+\s*\{[\s\S]*?\}/g, '[erro anterior]');
      out.push({ role: 'assistant', content: c.slice(0, 600) });
    }
  }
  const lastUser = messages[lastUserIdx];
  out.push({ role: 'user', content: String(lastUser.content || '').slice(0, 1500) });
  return out;
}

function deriveProjectName(prompt: string): string {
  const cleaned = prompt.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!cleaned) return 'Novo App';
  const trimmed = cleaned.replace(/[.!?]+$/g, '');
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  if (user.credits <= 0) {
    return NextResponse.json({ error: 'Créditos esgotados. Faça upgrade.' }, { status: 402 });
  }
  try {
    const { messages, model, project_id } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: 'messages required' }, { status: 400 });
    }
    const lastUser = [...messages].reverse().find((m: any) => m?.role === 'user');
    const requestedModel = typeof model === 'string' && model.trim() ? model.trim() : DEFAULT_MODEL;

    let projectId: number | null = null;
    if (typeof project_id === 'number' && Number.isFinite(project_id)) {
      const proj = await getProject(user.id, project_id);
      if (proj) projectId = proj.id;
    }
    if (!projectId) {
      const name = deriveProjectName(lastUser?.content || 'Novo App');
      const proj = await createProject(user.id, name);
      projectId = proj.id;
    }

    if (lastUser?.content) {
      await appendMessage(projectId, 'user', String(lastUser.content));
    }

    let reply: string;
    let tokens: number | null = null;
    let usedModel = requestedModel;
    const compact = compactHistory(messages);
    const baseMessages = [
      { role: 'system' as const, content: SYSTEM_PROMPT_BUILDER },
      ...compact,
    ];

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
        // Fallback automático: roda no Gemma local (sem limites de TPM)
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
    const html = extractHtml(reply);

    await appendMessage(projectId, 'assistant', reply, tokens ?? undefined);
    if (html) {
      await saveHtml(projectId, html);
      const proj = await getProject(user.id, projectId);
      if (proj && (proj.name === 'Novo App' || !proj.name)) {
        const refined = deriveProjectName(lastUser?.content || proj.name);
        if (refined && refined !== proj.name) {
          await updateProject(user.id, projectId, { name: refined });
        }
      }
    }

    await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);

    return NextResponse.json({ reply, project_id: projectId, html, model: usedModel });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
