import { NextRequest, NextResponse } from 'next/server';
import { aiCostTracker } from '@/core/ai/cost-tracker';
import { getSessionUser } from '@/modules/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/costs
 * 
 * Retorna custos de uso de AI
 * 
 * Query params:
 * - userId?: number - Ver custos de um usuário específico (admin only)
 * - projectId?: number - Ver custos de um projeto específico
 * - since?: number - Timestamp inicial (default: 30 dias atrás)
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedUserId = searchParams.get('userId');
    const projectId = searchParams.get('projectId');
    const since = searchParams.get('since');

    const sinceTimestamp = since
      ? parseInt(since, 10)
      : Date.now() - 30 * 24 * 60 * 60 * 1000; // 30 dias

    // Se pedir dados de outro usuário, precisa ser admin
    const targetUserId = requestedUserId
      ? parseInt(requestedUserId, 10)
      : user.id;

    if (targetUserId !== user.id && user.plan !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    let costs;
    let totalCost;

    if (projectId) {
      costs = aiCostTracker.getProjectCosts(parseInt(projectId, 10), sinceTimestamp);
      totalCost = costs.reduce((sum, c) => sum + c.totalCost, 0);
    } else {
      costs = aiCostTracker.getUserCosts(targetUserId, sinceTimestamp);
      totalCost = aiCostTracker.getUserTotalCost(targetUserId, sinceTimestamp);
    }

    // Agregar por provider
    const byProvider: Record<string, number> = {};
    const byModel: Record<string, number> = {};

    costs.forEach((c) => {
      byProvider[c.provider] = (byProvider[c.provider] || 0) + c.totalCost;
      byModel[c.model] = (byModel[c.model] || 0) + c.totalCost;
    });

    return NextResponse.json({
      ok: true,
      totalCost,
      entries: costs.length,
      byProvider,
      byModel,
      costs: costs.slice(-100), // Últimas 100 entradas
      since: sinceTimestamp,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err.message },
      { status: 500 },
    );
  }
}
