import 'server-only';
import { query, queryOne } from './db';
import { encrypt, decrypt } from './crypto';

const GITHUB_API = 'https://api.github.com';
const UA = 'Flow182-Connector';

export type GitHubIntegration = {
  id: number;
  user_id: number;
  provider: 'github';
  external_id: string | null;
  external_login: string | null;
  scopes: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type GitHubViewer = {
  id: number;
  login: string;
  avatar_url: string;
  name: string | null;
};

export async function exchangeCodeForToken(code: string): Promise<{
  access_token: string;
  scope: string;
  token_type: string;
}> {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('GITHUB_CLIENT_ID/GITHUB_CLIENT_SECRET not configured.');
  }
  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`github oauth http ${res.status}`);
  const j = (await res.json()) as { access_token?: string; scope?: string; token_type?: string; error?: string };
  if (!j.access_token) throw new Error(j.error || 'no access_token returned');
  return { access_token: j.access_token, scope: j.scope || '', token_type: j.token_type || 'bearer' };
}

export async function fetchViewer(accessToken: string): Promise<GitHubViewer> {
  const res = await fetch(`${GITHUB_API}/user`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json', 'User-Agent': UA },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`github user http ${res.status}`);
  return (await res.json()) as GitHubViewer;
}

export async function saveGitHubIntegration(
  userId: number,
  accessToken: string,
  scope: string,
  viewer: GitHubViewer
) {
  const enc = encrypt(accessToken);
  await query(
    `INSERT INTO integrations
       (user_id, provider, external_id, external_login, access_token_enc, scopes, metadata, updated_at)
     VALUES ($1, 'github', $2, $3, $4, $5, $6, NOW())
     ON CONFLICT (user_id, provider) DO UPDATE
       SET external_id = EXCLUDED.external_id,
           external_login = EXCLUDED.external_login,
           access_token_enc = EXCLUDED.access_token_enc,
           scopes = EXCLUDED.scopes,
           metadata = EXCLUDED.metadata,
           updated_at = NOW()`,
    [
      userId,
      String(viewer.id),
      viewer.login,
      enc,
      scope,
      JSON.stringify({ avatar_url: viewer.avatar_url, name: viewer.name }),
    ]
  );
}

export async function getGitHubIntegration(userId: number): Promise<GitHubIntegration | null> {
  return queryOne<GitHubIntegration>(
    `SELECT id, user_id, provider, external_id, external_login, scopes, metadata, created_at, updated_at
       FROM integrations WHERE user_id=$1 AND provider='github'`,
    [userId]
  );
}

export async function getGitHubAccessToken(userId: number): Promise<string | null> {
  const row = await queryOne<{ access_token_enc: string }>(
    `SELECT access_token_enc FROM integrations WHERE user_id=$1 AND provider='github'`,
    [userId]
  );
  if (!row) return null;
  try {
    return decrypt(row.access_token_enc);
  } catch {
    return null;
  }
}

export async function deleteGitHubIntegration(userId: number) {
  await query(`DELETE FROM integrations WHERE user_id=$1 AND provider='github'`, [userId]);
}

/** Action: create an issue on a repo using the user's stored token. */
export async function createIssue(
  userId: number,
  repoFullName: string,
  title: string,
  body?: string
): Promise<{ number: number; html_url: string }> {
  const token = await getGitHubAccessToken(userId);
  if (!token) throw new Error('GitHub not connected.');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repoFullName)) throw new Error('Invalid repo (expected owner/name).');
  const res = await fetch(`${GITHUB_API}/repos/${repoFullName}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': UA,
    },
    body: JSON.stringify({ title, body: body || '' }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`github create issue http ${res.status}: ${txt.slice(0, 200)}`);
  }
  const j = (await res.json()) as { number: number; html_url: string };
  return { number: j.number, html_url: j.html_url };
}

/** Verify HMAC-SHA256 signature from GitHub webhook (header X-Hub-Signature-256). */
export async function verifyWebhookSignature(
  raw: string,
  header: string | null,
  secret: string
): Promise<boolean> {
  if (!header || !header.startsWith('sha256=')) return false;
  const expectedHex = header.slice(7);
  const { createHmac, timingSafeEqual } = await import('crypto');
  const computed = createHmac('sha256', secret).update(raw).digest('hex');
  if (computed.length !== expectedHex.length) return false;
  try {
    return timingSafeEqual(Buffer.from(computed, 'hex'), Buffer.from(expectedHex, 'hex'));
  } catch {
    return false;
  }
}
