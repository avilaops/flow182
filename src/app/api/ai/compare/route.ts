import { NextRequest, NextResponse } from 'next/server';
import { modelComparison } from '@/core/model-comparison';
import { getSessionUser } from '@/modules/auth';
import { rateLimit } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 5; // Comparação consome muitos recursos
const RL_WINDOW = 300; // 5 minutos

/**
 * POST /api/ai/compare
 * 
 * Compara múltiplos modelos com o mesmo prompt
 * 
 * Body: {
 *   models?: string[],     // Modelos específicos OU
 *   prompt: string,        // Prompt para comparar
 *   auto?: boolean,        // true = compara modelos recomendados
 *   count?: number,        // Quantos modelos comparar (se auto=true)
 *   parallel?: boolean     // Executar em paralelo
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Rate limit rigoroso
    const rl = await rateLimit(`model-compare:${user.id}`, RL_MAX, RL_WINDOW);
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'Too many requests', resetIn: rl.resetIn },
        { status: 429 },
      );
    }

    const body = await req.json();
    const {
      models,
      prompt,
      auto = false,
      count = 3,
      parallel = false,
    } = body;

    if (!prompt) {
      return NextResponse.json(
        { error: 'prompt is required' },
        { status: 400 },
      );
    }

    let report;

    if (auto) {
      // Compara modelos recomendados automaticamente
      report = await modelComparison.compareRecommended(prompt, count);
    } else {
      // Compara modelos específicos
      if (!models || !Array.isArray(models) || models.length === 0) {
        return NextResponse.json(
          { error: 'models array is required when auto=false' },
          { status: 400 },
        );
      }

      if (models.length > 5) {
        return NextResponse.json(
          { error: 'Maximum 5 models per comparison' },
          { status: 400 },
        );
      }

      report = await modelComparison.compare(
        models,
        [{ role: 'user', content: prompt }],
        { parallel },
      );
    }

    // Formata relatório
    const markdown = modelComparison.formatReport(report);

    return NextResponse.json({
      ok: true,
      report,
      markdown,
    });
  } catch (err: any) {
    console.error('[Model Comparison Error]', err);
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
