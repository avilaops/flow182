import { NextRequest, NextResponse } from 'next/server';
import { aiRouter } from '@/core/ai/router';
import { getSessionUser } from '@/modules/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/metrics
 * 
 * Retorna métricas de uso dos AI providers
 * 
 * Query params:
 * - provider?: string - Filtrar por provider específico
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    
    // Apenas admins podem ver métricas
    if (!user || user.plan !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const provider = searchParams.get('provider');

    const metrics = aiRouter.getMetrics(provider || undefined);

    return NextResponse.json({
      ok: true,
      metrics,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
