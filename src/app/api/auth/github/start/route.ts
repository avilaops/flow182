// src/app/api/auth/github/start/route.ts
// Sign in / Sign up with GitHub — OAuth start (no auth required)
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { randomBytes } from 'crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATE_COOKIE = 'flow182_gh_signin_state';

export async function GET(req: NextRequest) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json({ error: 'GITHUB_CLIENT_ID not configured' }, { status: 500 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3182';
  const redirectUri = `${appUrl.replace(/\/+$/, '')}/api/auth/github/callback`;
  const state = randomBytes(24).toString('hex');

  // Optional: post-login redirect target (e.g. ?next=/api/billing/checkout?plan=pro)
  const next = req.nextUrl.searchParams.get('next') || '/dashboard';

  cookies().set(STATE_COOKIE, `${state}:${next}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'read:user user:email',
    state,
    allow_signup: 'true',
  });

  return NextResponse.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
}
