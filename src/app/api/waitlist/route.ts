import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/infra/db';
import { isValidEmail, normalizeEmail } from '@/infra/validation';
import { rateLimit, getClientIp } from '@/infra/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    // Anti spam: 10 entradas/IP/hora.
    const ip = getClientIp(req);
    const rl = await rateLimit(`waitlist:ip:${ip}`, 10, 3600);
    if (!rl.ok) {
      // Devolve 200 — atacante não precisa saber que está bloqueado.
      return NextResponse.json({ ok: true });
    }

    const body = await req.json().catch(() => ({}));
    const email = normalizeEmail(body?.email);
    const source = typeof body?.source === 'string' ? body.source.slice(0, 80) : null;
    const utm = typeof body?.utm === 'string' ? body.utm.slice(0, 500) : null;
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'E-mail inválido' }, { status: 400 });
    }
    await query(
      'INSERT INTO waitlist (email, source, utm) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING',
      [email, source, utm]
    );
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error('[api/waitlist]', e);
    return NextResponse.json({ error: 'Não foi possível registrar agora.' }, { status: 500 });
  }
}
