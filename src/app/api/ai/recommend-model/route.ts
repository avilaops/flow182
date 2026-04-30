import { NextRequest, NextResponse } from 'next/server';
import { smartModelRouter } from '@/core/ai/smart-router';
import { getSessionUser } from '@/modules/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/ai/recommend-model
 * 
 * Recomenda o melhor modelo para uma tarefa
 * 
 * Body: {
 *   prompt: string,
 *   context?: string,
 *   priority?: 'speed' | 'quality' | 'cost',
 *   compare?: boolean  // Se true, retorna múltiplas opções
 * }
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { prompt, context, priority, compare = false } = body;

    if (!prompt) {
      return NextResponse.json(
        { error: 'prompt is required' },
        { status: 400 },
      );
    }

    if (compare) {
      // Retorna múltiplas opções
      const task = smartModelRouter.analyzeTask(prompt, context);
      const recommendations = smartModelRouter.compareModels(task);

      return NextResponse.json({
        ok: true,
        task,
        recommendations,
      });
    }

    // Retorna recomendação única
    const recommendation = smartModelRouter.autoSelect(prompt, context, {
      priority,
    });

    return NextResponse.json({
      ok: true,
      recommendation,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
