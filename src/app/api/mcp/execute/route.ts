import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { executeAction } from '@/core/mcp';
import { ACTION_TYPES, type ActionType } from '@/core/mcp/actions';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * POST /api/mcp/execute
 *
 * Executa uma ação MCP em nome do usuário autenticado. O `userId` é sempre
 * extraído da sessão (não aceito do body) para evitar bypass.
 *
 * Body:
 *   { type: ActionType, projectId?: number, payload: object }
 *
 * Tipos permitidos por enquanto: somente ações de leitura/edição de projeto
 * e arquivos. Ações sensíveis (github.*) ficam internas até passarem por
 * uma camada de OAuth/permissão dedicada.
 */
const ALLOWED_FROM_HTTP: ReadonlySet<ActionType> = new Set<ActionType>([
  'project.read',
  'project.save_file',
  'project.build',
  'file.create',
  'file.update',
  'file.delete',
]);

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = await rateLimit(`mcp:execute:${user.id}`, 60, 60);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitas ações. Tente novamente em ${Math.ceil(rl.resetIn)} s.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  let body: { type?: unknown; projectId?: unknown; payload?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const type = body.type;
  if (typeof type !== 'string' || !ACTION_TYPES.includes(type as ActionType)) {
    return NextResponse.json({ error: 'Invalid action type' }, { status: 400 });
  }
  if (!ALLOWED_FROM_HTTP.has(type as ActionType)) {
    return NextResponse.json(
      { error: `Action ${type} cannot be executed via HTTP` },
      { status: 403 }
    );
  }

  const projectId =
    typeof body.projectId === 'number' && Number.isFinite(body.projectId)
      ? body.projectId
      : null;

  const payload =
    body.payload && typeof body.payload === 'object'
      ? (body.payload as Record<string, unknown>)
      : {};

  const result = await executeAction({
    type: type as ActionType,
    userId: user.id,
    projectId,
    payload,
  });

  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }
  return NextResponse.json(result);
}
