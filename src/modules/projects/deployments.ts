import 'server-only';
import { query, queryOne } from '@/infra/db';

export type DeploymentProvider = 'github' | 'hetzner';
export type DeploymentStatus = 'pending' | 'ok' | 'error';

export type DeploymentRow = {
  id: number;
  project_id: number;
  provider: DeploymentProvider;
  url: string | null;
  commit_sha: string | null;
  status: DeploymentStatus;
  error: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export async function recordDeployment(input: {
  projectId: number;
  provider: DeploymentProvider;
  url: string | null;
  commitSha: string | null;
  status: DeploymentStatus;
  error?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<DeploymentRow> {
  const row = await queryOne<DeploymentRow>(
    `INSERT INTO deployments
       (project_id, provider, url, commit_sha, status, error, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     RETURNING id, project_id, provider, url, commit_sha, status, error, metadata, created_at, updated_at`,
    [
      input.projectId,
      input.provider,
      input.url,
      input.commitSha,
      input.status,
      input.error ?? null,
      JSON.stringify(input.metadata ?? {}),
    ]
  );
  if (!row) throw new Error('failed to insert deployment');
  return row;
}

export async function listDeployments(
  projectId: number,
  limit = 20
): Promise<DeploymentRow[]> {
  return query<DeploymentRow>(
    `SELECT id, project_id, provider, url, commit_sha, status, error, metadata, created_at, updated_at
       FROM deployments
      WHERE project_id = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [projectId, limit]
  );
}

/**
 * Reconcilia uma row de deployment com o provider externo.
 * - github: sem-op (status já é definitivo após push).
 * - hetzner: se pending, tenta health check SSH (curl localhost:<port>/api/health).
 *   Se 200 → status='ok', senão permanece pending.
 */
export async function syncDeploymentStatus(
  userId: number,
  deploymentId: number
): Promise<DeploymentRow | null> {
  const row = await queryOne<DeploymentRow>(
    `SELECT id, project_id, provider, url, commit_sha, status, error, metadata, created_at, updated_at
       FROM deployments WHERE id = $1`,
    [deploymentId]
  );
  if (!row) return null;
  if (row.provider !== 'hetzner' || row.status !== 'pending') return row;

  // TODO: implementar SSH health check real:
  // const port = (row.metadata as { port?: number })?.port;
  // if (!port) return row;
  // ssh root@HETZNER_SSH_HOST "curl -sf http://localhost:${port}/api/health"
  // Se exit 0 → UPDATE status='ok', senão deixa pending

  console.log('[deployments:sync] hetzner health check (stub)', { id: row.id });
  return row; // stub: não altera status (ficará pending até implementação SSH real)
}
