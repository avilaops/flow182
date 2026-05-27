import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { query, queryOne } from '@/infra/db';
import { normalizeEmail, isValidEmail } from '@/infra/validation';
import { sendEmail } from '@/infra/email';
import { rateLimit, getClientIp } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    // Anti spam de e-mails: 5/IP/hora. Mesmo se rate-limited, devolvemos 200
    // pra não criar oráculo de IP (atacante já bloqueou e descobriu).
    const ip = getClientIp(req);
    const rl = await rateLimit(`auth:forgot:ip:${ip}`, 5, 3600);
    if (!rl.ok) {
      return NextResponse.json({ ok: true });
    }

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body.email);

    // Always respond 200 to avoid email enumeration
    if (!isValidEmail(email)) {
      return NextResponse.json({ ok: true });
    }

    // Anti spam de e-mails para a mesma vítima: 3/email/hora.
    const rlEmail = await rateLimit(`auth:forgot:email:${email}`, 3, 3600);
    if (!rlEmail.ok) {
      return NextResponse.json({ ok: true });
    }

    const user = await queryOne<{ id: number }>(
      'SELECT id FROM users WHERE email=$1',
      [email]
    );

    if (user) {
      const raw = crypto.randomBytes(32).toString('hex');
      const hash = crypto.createHash('sha256').update(raw).digest('hex');

      await query(
        `INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '1 hour')`,
        [hash, user.id]
      );

      const origin = req.headers.get('origin')
        || process.env.NEXT_PUBLIC_APP_URL
        || 'http://localhost:3182';
      const url = `${origin}/reset-password?token=${raw}`;

      await sendEmail({
        to: email,
        subject: 'Redefinir sua senha · Flow 182',
        text: `Olá! Para redefinir sua senha, acesse: ${url}\n\nO link expira em 1 hora. Se você não solicitou, ignore este email.`,
        html: `
          <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
            <h2 style="color: #FF3D7F;">Redefinir sua senha</h2>
            <p>Recebemos um pedido para redefinir a senha da sua conta no Flow 182.</p>
            <p style="margin: 24px 0;">
              <a href="${url}" style="display: inline-block; padding: 12px 24px; background: linear-gradient(135deg,#FF3D7F,#FF7A18); color: #fff; text-decoration: none; border-radius: 12px; font-weight: 600;">Redefinir senha</a>
            </p>
            <p style="color: #666; font-size: 14px;">Ou copie este link no navegador:<br/><span style="word-break: break-all;">${url}</span></p>
            <p style="color: #999; font-size: 12px; margin-top: 32px;">O link expira em 1 hora. Se você não solicitou, ignore este email.</p>
          </div>
        `,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[auth/forgot-password]', e);
    // Still return 200 to avoid leaking info
    return NextResponse.json({ ok: true });
  }
}
