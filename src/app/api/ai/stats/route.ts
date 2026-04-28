import 'server-only';
import { NextResponse } from 'next/server';

import { bootstrapObservability, getAiStats } from '@/core/ai/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/stats
 *
 * Snapshot agregado das requisições AI (janela rolling in-memory de até 1000
 * eventos `ai.gateway.send`). Retorna contadores por provider/mode/app,
 * latência avg/p50/p95, error rate e últimos N erros.
 *
 * Não requer auth — read-only e útil para debug. Mover sob `/admin` se for
 * exposto em produção.
 */
export async function GET() {
  bootstrapObservability();
  return NextResponse.json({ ok: true, stats: getAiStats() });
}
