import { NextRequest, NextResponse } from 'next/server';
import { classify } from '@/core/builder/pipeline';
import type { OnboardingAnswers } from '@/core/builder/questionnaire';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/onboarding/preview
 *
 * Body: { answers: OnboardingAnswers }
 *
 * Roda APENAS o classificador heurístico (sem LLM, sem persistência).
 * Permite ao wizard mostrar ao usuário, antes de gerar o app:
 *  - template selecionado
 *  - blocos que serão usados
 *  - tabelas Postgres detectadas
 *
 * Não consome créditos. Não autentica (a UI já está protegida).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const answers = (body?.answers ?? {}) as OnboardingAnswers;
    const c = classify(answers);
    return NextResponse.json({
      templateId: c.templateId,
      blocks: c.blocks,
      schema: c.schema,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: String(e?.message || e) },
      { status: 400 },
    );
  }
}
