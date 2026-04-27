import { NextRequest } from 'next/server';
import { classify } from '@/lib/builder/pipeline';
import type { OnboardingAnswers } from '@/lib/builder/questionnaire';
import { apiOkLegacy, apiFail } from '@/lib/api-response';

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
    return apiOkLegacy({
      templateId: c.templateId,
      blocks: c.blocks,
      schema: c.schema,
    });
  } catch (e: any) {
    return apiFail(String(e?.message || e), 400, { code: 'VALIDATION' });
  }
}
