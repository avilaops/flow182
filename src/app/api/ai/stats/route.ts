import 'server-only';
import { NextResponse } from 'next/server';

import { bootstrapObservability, getAiStats } from '@/core/ai/observability';
import { getSessionUser } from '@/modules/auth';
import { isAdmin } from '@/modules/auth/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/ai/stats
 *
 * Snapshot agregado das requisições AI (janela rolling in-memory de até 1000
 * eventos `ai.gateway.send`). Retorna contadores por provider/mode/app,
 * latência avg/p50/p95, error rate e últimos N erros.
 *
 * Restrito a admins (FLOW182_ADMIN_EMAILS) — ver docs/qa/AUDITORIA.md §L20.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!isAdmin(user)) {
    return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 });
  }
  bootstrapObservability();
  return NextResponse.json({ ok: true, stats: getAiStats() });
}
