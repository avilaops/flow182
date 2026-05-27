import { NextRequest, NextResponse } from 'next/server';
import { aiRouter } from '@/core/ai/router';
import { getSessionUser } from '@/modules/auth';
import { rateLimit } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RL_MAX = 30;
const RL_WINDOW = 60;

/**
 * GET /api/ai/models
 * 
 * Lista todos os modelos disponíveis de todos os providers
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const models = await aiRouter.listAllModels();

    return NextResponse.json({
      models,
      count: models.length,
      providers: [...new Set(models.map((m) => m.provider))],
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Failed to list models', details: err.message },
      { status: 500 },
    );
  }
}
