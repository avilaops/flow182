import { NextRequest, NextResponse } from 'next/server';
import { queryOne } from '@/infra/db';
import { verifyPassword, createSession } from '@/modules/auth';
import { normalizeEmail, isValidEmail } from '@/infra/validation';
import { rateLimit, rateLimitHeaders, getClientIp } from '@/infra/rate-limit';
import { trackEvent } from '@/modules/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    // 10 tentativas/IP/15min — defesa anti credential stuffing.
    const rlIp = await rateLimit(`auth:signin:ip:${ip}`, 10, 900);
    if (!rlIp.ok) {
      return NextResponse.json(
        { error: `Muitas tentativas. Tente novamente em ${Math.ceil(rlIp.resetIn / 60)} min.` },
        { status: 429, headers: rateLimitHeaders(rlIp) }
      );
    }

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body.email);
    const password = body.password;

    if (!isValidEmail(email) || typeof password !== 'string' || !password) {
      return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 401, headers: rateLimitHeaders(rlIp) });
    }

    // 5 tentativas/email/15min — defesa anti brute-force específico.
    const rlEmail = await rateLimit(`auth:signin:email:${email}`, 5, 900);
    if (!rlEmail.ok) {
      return NextResponse.json(
        { error: `Conta temporariamente bloqueada. Tente novamente em ${Math.ceil(rlEmail.resetIn / 60)} min.` },
        { status: 429, headers: rateLimitHeaders(rlEmail) }
      );
    }

    const user = await queryOne<{ id: number; password_hash: string }>(
      'SELECT id, password_hash FROM users WHERE email=$1',
      [email]
    );
    if (!user) {
      return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 401, headers: rateLimitHeaders(rlEmail) });
    }
    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 401, headers: rateLimitHeaders(rlEmail) });
    }

    await createSession(user.id);
    trackEvent('signin', { userId: user.id, props: { method: 'password' } });
    return NextResponse.json({ ok: true }, { headers: rateLimitHeaders(rlEmail) });
  } catch (e: any) {
    console.error('[auth/signin]', e);
    return NextResponse.json({ error: 'Não foi possível entrar agora. Tente novamente.' }, { status: 500 });
  }
}
