import { NextRequest, NextResponse } from 'next/server';
import { templateGenerator } from '@/core/builder/template-generator';
import type { TemplateGenerationRequest } from '@/core/builder/template-generator';
import { getSessionUser } from '@/modules/auth';
import { rateLimit } from '@/infra/rate-limit';
import { trackEvent } from '@/modules/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 10; // Limite menor pois gera muito conteúdo
const RL_WINDOW = 300; // 5 minutos

/**
 * POST /api/templates/generate
 * 
 * Gera um template dinamicamente usando AI
 * 
 * Body: TemplateGenerationRequest
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit
    const rl = await rateLimit(`template-gen:${user.id}`, RL_MAX, RL_WINDOW);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'Too many requests', resetIn: rl.resetIn },
        { status: 429 },
      );
    }

    const body: TemplateGenerationRequest = await req.json();

    // Validação básica
    if (!body.name || !body.description || !body.category) {
      return NextResponse.json(
        { error: 'name, description, and category are required' },
        { status: 400 },
      );
    }

    // Gera template
    const template = await templateGenerator.generate(body);

    trackEvent('template_generated', {
      userId: user.id,
      props: {
        category: body.category,
        model: template.metadata.model,
        tokens: template.metadata.tokens,
      },
    });

    return NextResponse.json({
      ok: true,
      template,
    });
  } catch (err: any) {
    console.error('[Template Generation Error]', err);
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
