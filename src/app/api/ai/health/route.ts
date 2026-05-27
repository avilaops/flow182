import { NextRequest, NextResponse } from 'next/server';
import { aiRouter } from '@/core/ai/router';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/health
 * 
 * Health check de todos os AI providers
 */
export async function GET(req: NextRequest) {
  try {
    const results = await aiRouter.healthCheckAll();
    const allHealthy = Object.values(results).every((v) => v === true);

    return NextResponse.json(
      {
        status: allHealthy ? 'healthy' : 'degraded',
        providers: results,
        timestamp: new Date().toISOString(),
      },
      { status: allHealthy ? 200 : 503 },
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        status: 'error',
        error: err.message,
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}
