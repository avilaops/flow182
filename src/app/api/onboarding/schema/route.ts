import { NextResponse } from 'next/server';
import { QUESTIONS } from '@/core/builder/questionnaire';
import { listTemplates } from '@/core/builder/templates';
import { listBlocks } from '@/core/builder/blocks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/onboarding/schema
 *
 * Expõe o esquema do questionário, lista de templates e blocos.
 * Permite que a UI seja totalmente data-driven.
 */
export async function GET() {
  return NextResponse.json({
    questions: QUESTIONS,
    templates: listTemplates().map(t => ({
      id: t.id,
      name: t.name,
      short: t.short,
      longDescription: t.longDescription,
      defaultBlocks: t.defaultBlocks,
    })),
    blocks: listBlocks(),
  });
}
