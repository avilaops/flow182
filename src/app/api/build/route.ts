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
    if (isOllamaModel(requestedModel)) {
      const out = await ollamaChatCompletion({
        model: requestedModel,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT_BUILDER },
          ...messages.map((m: any) => ({ role: m.role, content: m.content })),
        ],
        temperature: 0.6,
        max_tokens: 8000,
      });
      reply = out.content;
      tokens = out.total_tokens;
    } else {
      const completion = await groq.chat.completions.create({
        model: requestedModel,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT_BUILDER },
          ...messages.map((m: any) => ({ role: m.role, content: m.content })),
        ],
        temperature: 0.6,
        max_tokens: 16000,
      });
      reply = completion.choices[0]?.message?.content || '';
      tokens = (completion as any)?.usage?.total_tokens ?? null;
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

    return NextResponse.json({ reply, project_id: projectId, html });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
