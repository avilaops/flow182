// src/app/api/auth/github/callback/route.ts
// GitHub OAuth callback for sign-in / sign-up (no prior session required).
// Integration linking lives at /api/integrations/github/callback (different cookie).
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { query, queryOne } from '@/infra/db';
import { createSession } from '@/modules/auth';
import { exchangeCodeForToken, fetchViewer } from '@/modules/integrations/github';
import { trackEvent } from '@/modules/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SIGNIN_COOKIE = 'flow182_gh_signin_state';

function fail(reason: string) {
  const url = new URL('/signin', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3182');
  url.searchParams.set('error', `github_${reason}`);
  return NextResponse.redirect(url);
}

async function fetchPrimaryEmail(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch('https://api.github.com/user/emails', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Flow182',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const list = (await res.json()) as Array<{ email: string; primary: boolean; verified: boolean }>;
    const primary =
      list.find((e) => e.primary && e.verified) ||
      list.find((e) => e.verified) ||
      list[0];
    return primary?.email ?? null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');

  const c = cookies();
  const raw = c.get(SIGNIN_COOKIE)?.value;
  c.delete(SIGNIN_COOKIE);

  if (!code || !state || !raw) return fail('missing_code');
  const [cookieState, next = '/dashboard'] = raw.split(':');
  if (state !== cookieState) return fail('bad_state');

  try {
    const { access_token } = await exchangeCodeForToken(code);
    const viewer = await fetchViewer(access_token);
    const email =
      (await fetchPrimaryEmail(access_token)) ||
      `${viewer.login}@users.noreply.github.com`;

    // 1) Try by github_id
    let user = await queryOne<{ id: number }>(
      `SELECT id FROM users WHERE github_id = $1`,
      [viewer.id]
    );

    // 2) Try by email — link the existing account
    if (!user) {
      user = await queryOne<{ id: number }>(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1)`,
        [email]
      );
      if (user) {
        await query(
          `UPDATE users
              SET github_id=$1,
                  github_login=$2,
                  avatar_url=COALESCE(avatar_url,$3),
                  updated_at=NOW()
            WHERE id=$4`,
          [viewer.id, viewer.login, viewer.avatar_url, user.id]
        );
      }
    }

    // 3) Create new user (passwordless)
    let isNew = false;
    if (!user) {
      const rows = await query<{ id: number }>(
        `INSERT INTO users (email, name, avatar_url, github_id, github_login, password_hash, plan, credits)
         VALUES ($1, $2, $3, $4, $5, NULL, 'free', 50)
         RETURNING id`,
        [email, viewer.name || viewer.login, viewer.avatar_url, viewer.id, viewer.login]
      );
      user = rows[0];
      isNew = true;
    }

    await createSession(user.id);
    trackEvent(isNew ? 'signup_github' : 'signin_github', {
      userId: user.id,
      props: { github_login: viewer.login },
    });

    const dest = new URL(next.startsWith('/') ? next : '/dashboard', req.url);
    if (isNew) dest.searchParams.set('welcome', '1');
    return NextResponse.redirect(dest);
  } catch (e) {
    console.error('[github oauth signin]', e);
    return fail('exchange_failed');
  }
}
