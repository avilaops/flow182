import { NextRequest, NextResponse } from 'next/server';
import { groq, DEFAULT_MODEL, SYSTEM_PROMPT_BUILDER } from '@/lib/groq';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  if (user.credits <= 0) {
    return NextResponse.json({ error: 'Créditos esgotados. Faça upgrade.' }, { status: 402 });
  }
  try {
    const { messages } = await req.json();
    const completion = await groq.chat.completions.create({
      model: DEFAULT_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT_BUILDER },
        ...messages.map((m: any) => ({ role: m.role, content: m.content })),
      ],
      temperature: 0.6,
      max_tokens: 16000,
    });
    const reply = completion.choices[0]?.message?.content || '';
    await query('UPDATE users SET credits = credits - 1 WHERE id=$1', [user.id]);
    return NextResponse.json({ reply });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
