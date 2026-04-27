import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/infra/db';
import { hashPassword, createSession } from '@/modules/auth';
import { normalizeEmail, isValidEmail, isValidPassword, sanitizeName } from '@/infra/validation';
import { rateLimit, rateLimitHeaders, getClientIp } from '@/infra/rate-limit';
import { trackEvent } from '@/modules/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    // 5 cadastros/IP/hora — anti spam de contas.
    const rl = await rateLimit(`auth:signup:ip:${ip}`, 5, 3600);
    if (!rl.ok) {
      return NextResponse.json(
        { error: `Muitos cadastros. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.` },
        { status: 429, headers: rateLimitHeaders(rl) }
      );
    }

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body.email);
    const password = body.password;
    const name = sanitizeName(body.name);

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Email inválido.' }, { status: 400 });
    }
    if (!isValidPassword(password)) {
      return NextResponse.json({ error: 'Senha precisa ter entre 6 e 200 caracteres.' }, { status: 400 });
    }

    const existing = await queryOne('SELECT id FROM users WHERE email=$1', [email]);
    if (existing) {
      return NextResponse.json({ error: 'Email já cadastrado.' }, { status: 409 });
    }

    const hash = await hashPassword(password);
    const [user] = await query<{ id: number }>(
      'INSERT INTO users (email, name, password_hash) VALUES ($1,$2,$3) RETURNING id',
      [email, name, hash]
    );
    await createSession(user.id);
    trackEvent('signup', { userId: user.id, props: { method: 'password' } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error('[auth/signup]', e);
    return NextResponse.json({ error: 'Não foi possível criar a conta. Tente novamente.' }, { status: 500 });
  }
}
