import 'server-only';
import {
  exchangeCodeForToken,
  fetchViewer,
  saveGitHubIntegration,
  getGitHubIntegration,
  deleteGitHubIntegration,
  createIssue,
  type GitHubIntegration,
} from '@/lib/github';
import { UpstreamError, ValidationError, ForbiddenError } from '@/lib/errors';

/**
 * integrationService.ts — Phase 03 (Services Layer)
 *
 * Camada fina sobre `src/lib/github.ts` para padronizar erros (BaseAppError)
 * e centralizar a "view-model" usada pelas rotas de integrações.
 *
 * Mantém o webhook signature-verification em `src/lib/github.ts` — é um
 * helper puro e a rota de webhook continua importando direto.
 */

export type GitHubStatus =
  | { connected: false }
  | {
      connected: true;
      login: string | null;
      scopes: string | null;
      connected_at: string;
      metadata: Record<string, unknown>;
    };

export async function getGithubStatus(userId: number): Promise<GitHubStatus> {
  const row = await getGitHubIntegration(userId);
  if (!row) return { connected: false };
  return {
    connected: true,
    login: row.external_login,
    scopes: row.scopes,
    connected_at: row.created_at,
    metadata: row.metadata,
  };
}

/**
 * Conclui o OAuth (callback): troca code -> token, busca viewer e salva.
 * Lança UpstreamError em caso de falha de rede/validação remota.
 */
export async function connectGithub(userId: number, code: string): Promise<GitHubIntegration | null> {
  if (!code) throw new ValidationError('missing_code');
  try {
    const { access_token, scope } = await exchangeCodeForToken(code);
    const viewer = await fetchViewer(access_token);
    await saveGitHubIntegration(userId, access_token, scope, viewer);
  } catch (e: any) {
    throw new UpstreamError(`github_exchange_failed: ${String(e?.message || e).slice(0, 200)}`);
  }
  return getGitHubIntegration(userId);
}

export async function disconnectGithub(userId: number): Promise<void> {
  await deleteGitHubIntegration(userId);
}

/**
 * Cria uma issue em `owner/repo`. Valida payload, traduz "not connected"
 * em ForbiddenError (412 ficaria semanticamente melhor mas mantemos 403
 * via ForbiddenError; rotas legadas que precisem de 412 podem mapear
 * manualmente — ver integrations/github/actions/create-issue/route.ts).
 */
export async function createGithubIssue(
  userId: number,
  repo: string,
  title: string,
  body: string,
): Promise<{ number: number; html_url: string }> {
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    throw new ValidationError('invalid_repo');
  }
  if (!title || title.length > 256) {
    throw new ValidationError('invalid_title');
  }
  if ((body || '').length > 10_000) {
    throw new ValidationError('body_too_long');
  }
  try {
    return await createIssue(userId, repo, title, body || '');
  } catch (e: any) {
    const msg = String(e?.message || '').slice(0, 200);
    if (msg.includes('not connected')) {
      throw new ForbiddenError('not_connected');
    }
    throw new UpstreamError(`github_error: ${msg}`, 502);
  }
}
