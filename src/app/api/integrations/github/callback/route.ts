import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getSessionUser } from '@/modules/auth';
import { exchangeCodeForToken, fetchViewer, saveGitHubIntegration } from '@/modules/integrations/github';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATE_COOKIE = 'flow182_gh_oauth_state';

function fail(reason: string) {
  const url = new URL('/settings/integrations', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3182');
  url.searchParams.set('error', reason);
  return NextResponse.redirect(url);
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL('/signin', req.url));

  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const cookieState = cookies().get(STATE_COOKIE)?.value;
  cookies().delete(STATE_COOKIE);

  if (!code) return fail('missing_code');
  if (!state || !cookieState || state !== cookieState) return fail('bad_state');

  try {
    const { access_token, scope } = await exchangeCodeForToken(code);
    const viewer = await fetchViewer(access_token);
    await saveGitHubIntegration(user.id, access_token, scope, viewer);
  } catch {
    return fail('exchange_failed');
  }

  const url = new URL('/settings/integrations', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3182');
  url.searchParams.set('connected', 'github');
  return NextResponse.redirect(url);
}
