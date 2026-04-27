import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { query, queryOne } from '@/infra/db';
import { hashPassword, createSession } from '@/modules/auth';
import { isValidPassword } from '@/infra/validation';
import { rateLimit, getClientIp } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    // Anti brute-force de tokens: 20 tentativas/IP/hora.
    const ip = getClientIp(req);
    const rl = await rateLimit(`auth:reset:ip:${ip}`, 20, 3600);
    if (!rl.ok) {
      return NextResponse.json({ error: 'Muitas tentativas. Tente novamente mais tarde.' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === 'string' ? body.token : '';
    const password = body.password;

    if (!token || token.length !== 64) {
      return NextResponse.json({ error: 'Token inválido ou expirado.' }, { status: 400 });
    }
    if (!isValidPassword(password)) {
      return NextResponse.json({ error: 'Senha precisa ter entre 6 e 200 caracteres.' }, { status: 400 });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const row = await queryOne<{ user_id: number; expires_at: Date; used_at: Date | null }>(
      `SELECT user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash=$1`,
      [tokenHash]
    );

    if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: 'Token inválido ou expirado.' }, { status: 400 });
    }

    const newHash = await hashPassword(password);
    await query('UPDATE users SET password_hash=$1 WHERE id=$2', [newHash, row.user_id]);
    await query('UPDATE password_reset_tokens SET used_at=NOW() WHERE token_hash=$1', [tokenHash]);
    // Invalidate any other outstanding tokens for the user
    await query(
      `UPDATE password_reset_tokens SET used_at=NOW()
       WHERE user_id=$1 AND used_at IS NULL`,
      [row.user_id]
    );

    await createSession(row.user_id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[auth/reset-password]', e);
    return NextResponse.json({ error: 'Não foi possível redefinir a senha.' }, { status: 500 });
  }
}
