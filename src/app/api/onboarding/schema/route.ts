import { QUESTIONS } from '@/lib/builder/questionnaire';
import { listTemplates } from '@/lib/builder/templates';
import { listBlocks } from '@/lib/builder/blocks';
import { apiOkLegacy } from '@/lib/api-response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/onboarding/schema
 *
 * Expõe o esquema do questionário, lista de templates e blocos.
 * Permite que a UI seja totalmente data-driven.
 */
export async function GET() {
  return apiOkLegacy({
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
