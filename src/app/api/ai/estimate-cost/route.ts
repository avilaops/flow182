import { NextRequest, NextResponse } from 'next/server';
import { aiCostTracker } from '@/core/ai/cost-tracker';
import { aiRouter } from '@/core/ai/router';
import { getSessionUser } from '@/modules/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/ai/estimate-cost
 * 
 * Estima custo de uma request antes de executá-la
 * 
 * Body: { model: string, prompt: string, maxTokens?: number }
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { model, prompt, maxTokens = 2000 } = body;

    if (!model || !prompt) {
      return NextResponse.json(
        { error: 'model and prompt are required' },
        { status: 400 },
      );
    }

    // Busca informações do modelo
    const allModels = await aiRouter.listAllModels();
    const modelInfo = allModels.find((m) => m.id === model);

    if (!modelInfo) {
      return NextResponse.json(
        { error: 'Model not found' },
        { status: 404 },
      );
    }

    const estimate = aiCostTracker.estimateCost(prompt, maxTokens, modelInfo);

    return NextResponse.json({
      ok: true,
      model: modelInfo.name,
      provider: modelInfo.provider,
      ...estimate,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
