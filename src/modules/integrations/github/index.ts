import 'server-only';
import { query, queryOne } from '@/infra/db';
import { encrypt, decrypt } from '@/infra/crypto';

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

// ============================================================================
// Fase 06 — Deploy automático: criar repositório a partir de uma ProjectTree
// e abrir Pull Requests programaticamente.
// ============================================================================

type GhFile = { path: string; content: string };

async function ghFetch(
  token: string,
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  return fetch(`${GITHUB_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': UA,
      ...(init.headers ?? {}),
    },
  });
}

async function ghJson<T>(res: Response, ctx: string): Promise<T> {
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`github ${ctx} http ${res.status}: ${txt.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

/**
 * Cria (ou reutiliza) um repositório do usuário e faz um commit inicial
 * contendo todos os `files` informados. Idempotente: se o repo já existe,
 * apenas adiciona um novo commit.
 *
 * Estratégia (Git Data API):
 *   1. Tenta criar repo via POST /user/repos (ou /orgs/{org}/repos se opts.org).
 *      Se já existe, segue.
 *   2. Pega ref atual de `main` (se houver).
 *   3. Cria 1 blob por arquivo.
 *   4. Cria tree com base na ref existente (ou tree vazia se repo novo).
 *   5. Cria commit apontando para a tree.
 *   6. Atualiza/cria a ref `refs/heads/main`.
 */
export async function createRepoFromFiles(
  userId: number,
  repoName: string,
  files: GhFile[],
  opts: { description?: string; private?: boolean; org?: string } = {}
): Promise<{ repo: string; commitSha: string; htmlUrl: string }> {
  const token = await getGitHubAccessToken(userId);
  if (!token) throw new Error('GitHub not connected.');
  if (!/^[\w.-]+$/.test(repoName)) throw new Error('Invalid repoName.');
  if (files.length === 0) throw new Error('No files to commit.');

  // 1. Cria repo (ignora 422 = já existe). Se opts.org, tenta em /orgs/{org}/repos primeiro.
  let createPath = '/user/repos';
  if (opts.org && /^[\w.-]+$/.test(opts.org)) {
    createPath = `/orgs/${opts.org}/repos`;
  }
  const createRes = await ghFetch(token, createPath, {
    method: 'POST',
    body: JSON.stringify({
      name: repoName,
      description: opts.description ?? 'Generated by Flow182',
      private: opts.private ?? false,
      auto_init: true,
    }),
  });
  let viewer: { login: string; html_url: string };
  if (createRes.ok) {
    const j = (await createRes.json()) as { owner: { login: string }; html_url: string };
    viewer = { login: j.owner.login, html_url: j.html_url };
  } else if (createRes.status === 422 || createRes.status === 404) {
    // 422 = repo já existe, 404 = sem acesso à org. Fallback: user repo ou descobrir owner.
    const me = await ghJson<{ login: string }>(
      await ghFetch(token, '/user'),
      'viewer'
    );
    const owner = opts.org && createRes.status === 422 ? opts.org : me.login;
    viewer = { login: owner, html_url: `https://github.com/${owner}/${repoName}` };
  } else {
    const txt = await createRes.text().catch(() => '');
    throw new Error(`github create repo http ${createRes.status}: ${txt.slice(0, 200)}`);
  }
  const fullName = `${viewer.login}/${repoName}`;

  // 2. Pega ref atual de main (auto_init garante existência).
  const refRes = await ghFetch(token, `/repos/${fullName}/git/ref/heads/main`);
  const ref = await ghJson<{ object: { sha: string } }>(refRes, 'get ref');
  const baseSha = ref.object.sha;

  // 3. Cria blobs.
  const blobs: { path: string; sha: string }[] = [];
  for (const f of files) {
    const blob = await ghJson<{ sha: string }>(
      await ghFetch(token, `/repos/${fullName}/git/blobs`, {
        method: 'POST',
        body: JSON.stringify({
          content: Buffer.from(f.content, 'utf8').toString('base64'),
          encoding: 'base64',
        }),
      }),
      'create blob'
    );
    blobs.push({ path: f.path, sha: blob.sha });
  }

  // 4. Cria tree apoiada na tree atual.
  const tree = await ghJson<{ sha: string }>(
    await ghFetch(token, `/repos/${fullName}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({
        base_tree: baseSha,
        tree: blobs.map((b) => ({
          path: b.path,
          mode: '100644',
          type: 'blob',
          sha: b.sha,
        })),
      }),
    }),
    'create tree'
  );

  // 5. Cria commit.
  const commit = await ghJson<{ sha: string }>(
    await ghFetch(token, `/repos/${fullName}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({
        message: 'flow182: sync project_files',
        tree: tree.sha,
        parents: [baseSha],
      }),
    }),
    'create commit'
  );

  // 6. Atualiza ref.
  await ghJson<{ ref: string }>(
    await ghFetch(token, `/repos/${fullName}/git/refs/heads/main`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: commit.sha, force: false }),
    }),
    'update ref'
  );

  return { repo: fullName, commitSha: commit.sha, htmlUrl: viewer.html_url };
}

/** Abre um Pull Request entre dois branches do mesmo repositório. */
export async function createPullRequest(
  userId: number,
  repoFullName: string,
  head: string,
  base: string,
  title: string,
  body?: string
): Promise<{ number: number; url: string }> {
  const token = await getGitHubAccessToken(userId);
  if (!token) throw new Error('GitHub not connected.');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repoFullName)) throw new Error('Invalid repo.');

  const j = await ghJson<{ number: number; html_url: string }>(
    await ghFetch(token, `/repos/${repoFullName}/pulls`, {
      method: 'POST',
      body: JSON.stringify({ title, head, base, body: body ?? '' }),
    }),
    'create pr'
  );
  return { number: j.number, url: j.html_url };
}

