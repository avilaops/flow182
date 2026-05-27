import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { listActions } from '@/core/mcp';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/mcp/actions?projectId=12&limit=50
 *
 * Lista o histórico de ações MCP do usuário (audit trail).
 */
export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const url = new URL(req.url);
  const projectIdRaw = Number(url.searchParams.get('projectId'));
  const projectId =
    Number.isFinite(projectIdRaw) && projectIdRaw > 0 ? projectIdRaw : undefined;

  const limitRaw = Number(url.searchParams.get('limit'));
  const limit =
    Number.isFinite(limitRaw) && limitRaw > 0 && limitRaw <= 200
      ? limitRaw
      : 50;

  const actions = await listActions(user.id, { projectId, limit });
  return NextResponse.json({ actions });
}
