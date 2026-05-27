import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/modules/auth';
import { getProject, listDeployments, syncDeploymentStatus } from '@/modules/projects';
import { executeAction } from '@/core/mcp';
import { rateLimit, rateLimitHeaders } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 120;

function parseId(s: string) {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * GET /api/projects/:id/deploy
 *
 * Lista os 5 deploys mais recentes, reconciliando o estado dos pendings
 * Hetzner com o provider (best-effort, inline health check).
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });
  const project = await getProject(user.id, id);
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const initial = await listDeployments(id, 5);
  // Sync inline best-effort para os pendings Hetzner (health check SSH stub).
  const synced = await Promise.all(
    initial.map(async (d) => {
      if (d.provider === 'hetzner' && d.status === 'pending') {
        try {
          return (await syncDeploymentStatus(user.id, d.id)) ?? d;
        } catch (err) {
          console.warn('[deployments:sync] failed', { id: d.id, err });
          return d;
        }
      }
      return d;
    })
  );
  return NextResponse.json({ deployments: synced });
}

/**
 * POST /api/projects/:id/deploy
 *
 * Dispara `engine.deploy()` via MCP project.deploy. Persiste 1 row em
 * `deployments` por provider (github + hetzner, best-effort). Rate-limit
 * 5 deploys / 5 min por usuário.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = parseId(params.id);
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 });

  const project = await getProject(user.id, id);
  if (!project) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const rl = await rateLimit(`deploy:${user.id}`, 5, 300);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Aguarde ${Math.ceil(rl.resetIn)}s antes de novo deploy.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  const result = await executeAction({
    type: 'project.deploy',
    userId: user.id,
    projectId: id,
    payload: { engine: 'web' },
  });
  const deployments = await listDeployments(id, 5);
  return NextResponse.json({ result, deployments });
}
