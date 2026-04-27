// src/app/api/auth/github/callback/route.ts
// Unified GitHub OAuth callback — handles BOTH:
//   • Sign in / Sign up (cookie: flow182_gh_signin_state) — no auth required
//   • Connect integration (cookie: flow182_gh_oauth_state) — requires session
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { query, queryOne } from '@/lib/db';
import { createSession, getSessionUser } from '@/lib/auth';
import {
  exchangeCodeForToken,
  fetchViewer,
  saveGitHubIntegration,
} from '@/lib/github';
import { trackEvent } from '@/lib/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SIGNIN_COOKIE = 'flow182_gh_signin_state';
const INTEGRATION_COOKIE = 'flow182_gh_oauth_state';

function failSignin(reason: string) {
  const url = new URL('/signin', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3182');
  url.searchParams.set('error', `github_${reason}`);
  return NextResponse.redirect(url);
}

function failIntegration(reason: string) {
  const url = new URL(
    '/settings/integrations',
    process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3182'
  );
  url.searchParams.set('error', reason);
  return NextResponse.redirect(url);
}

async function fetchPrimaryEmail(accessToken: string): Promise<string | null> {
  try {
    const res = await fetch('https://api.github.com/user/emails', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Flow182-Connector',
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
  const signinRaw = c.get(SIGNIN_COOKIE)?.value;
  const integrationState = c.get(INTEGRATION_COOKIE)?.value;
  c.delete(SIGNIN_COOKIE);
  c.delete(INTEGRATION_COOKIE);

  if (!code || !state) {
    return signinRaw ? failSignin('missing_code') : failIntegration('missing_code');
  }

  // -------- Integration linking flow (logged-in user) --------
  if (integrationState) {
    if (state !== integrationState) return failIntegration('bad_state');
    const user = await getSessionUser();
    if (!user) return NextResponse.redirect(new URL('/signin', req.url));
    try {
      const { access_token, scope } = await exchangeCodeForToken(code);
      const viewer = await fetchViewer(access_token);
      await saveGitHubIntegration(user.id, access_token, scope, viewer);
      // Also link github_id on users for future sign-ins
      await query(
        `UPDATE users SET github_id=$1, github_login=$2 WHERE id=$3 AND github_id IS NULL`,
        [viewer.id, viewer.login, user.id]
      );
      const url = new URL(
        '/settings/integrations',
        process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3182'
      );
      url.searchParams.set('connected', 'github');
      return NextResponse.redirect(url);
    } catch (e) {
      console.error('[github oauth callback / integration]', e);
      return failIntegration('exchange_failed');
    }
  }

  // -------- Sign in / Sign up flow (no session required) --------
  if (!signinRaw) return failSignin('bad_state');
  const [cookieState, next = '/dashboard'] = signinRaw.split(':');
  if (state !== cookieState) return failSignin('bad_state');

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

    // 2) Try by email (link existing account)
    if (!user) {
      user = await queryOne<{ id: number }>(
        `SELECT id FROM users WHERE LOWER(email) = LOWER($1)`,
        [email]
      );
      if (user) {
        await query(
          `UPDATE users SET github_id=$1, github_login=$2, avatar_url=COALESCE(avatar_url,$3) WHERE id=$4`,
          [viewer.id, viewer.login, viewer.avatar_url, user.id]
        );
        await trackEvent('github_account_linked', { userId: user.id });
      }
    }

    // 3) Create new user
    let isNew = false;
    if (!user) {
      const rows = await query<{ id: number }>(
        `INSERT INTO users (email, name, avatar_url, github_id, github_login, password_hash)
         VALUES ($1, $2, $3, $4, $5, NULL)
         RETURNING id`,
        [email, viewer.name || viewer.login, viewer.avatar_url, viewer.id, viewer.login]
      );
      user = rows[0];
      isNew = true;
      await trackEvent('signup_completed', {
        userId: user.id,
        properties: { email, source: 'github_oauth' },
      });
    } else {
      await trackEvent('user_login', {
        userId: user.id,
        properties: { method: 'github' },
      });
    }

    await createSession(user.id);

    const dest = new URL(next.startsWith('/') ? next : '/dashboard', req.url);
    if (isNew) dest.searchParams.set('welcome', '1');
    return NextResponse.redirect(dest);
  } catch (e) {
    console.error('[github oauth callback / signin]', e);
    return failSignin('exchange_failed');
  }
}
