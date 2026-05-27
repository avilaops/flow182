import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/infra/db';
import { getSessionUser } from '@/modules/auth';
import { isValidEmail, normalizeEmail, sanitizeName } from '@/infra/validation';
import { rateLimit, rateLimitHeaders, getClientIp } from '@/infra/rate-limit';
import { sendEmail } from '@/infra/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SUPPORT_INBOX = process.env.CONTACT_INBOX || process.env.SMTP_FROM || 'nicolas@avilaops.com';

function trim(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, max);
}

// Remove CR/LF para evitar header injection em assuntos/nomes/emails que vão pro SMTP.
function stripCrlf(s: string): string {
  return s.replace(/[\r\n]+/g, ' ');
}

function escape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(req: NextRequest) {
  // IP-based rate limit: 5 envios por hora a partir do mesmo IP.
  const ip = getClientIp(req);
  const rl = await rateLimit(`contact:ip:${ip}`, 5, 3600);
  if (!rl.ok) {
    return NextResponse.json(
      { error: `Muitos envios. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.` },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));

    // Honeypot — deve estar vazio. Se preenchido, finge sucesso pra não revelar pro bot.
    if (typeof body?.website === 'string' && body.website.trim().length > 0) {
      return NextResponse.json({ ok: true });
    }

    const name = sanitizeName(body?.name);
    const email = normalizeEmail(body?.email);
    const company = stripCrlf(trim(body?.company, 120));
    const subject = stripCrlf(trim(body?.subject, 200));
    const message = trim(body?.message, 5000);

    if (!name) return NextResponse.json({ error: 'Informe seu nome.' }, { status: 400 });
    if (!isValidEmail(email)) return NextResponse.json({ error: 'E-mail inválido.' }, { status: 400 });
    if (subject.length < 3) return NextResponse.json({ error: 'Assunto muito curto.' }, { status: 400 });
    if (message.length < 10) return NextResponse.json({ error: 'Mensagem muito curta.' }, { status: 400 });

    const user = await getSessionUser();
    const userAgent = req.headers.get('user-agent')?.slice(0, 500) || null;

    await query(
      `INSERT INTO contact_messages (user_id, name, email, company, subject, message, ip, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [user?.id ?? null, name, email, company || null, subject, message, ip, userAgent]
    );

    // Envia o e-mail (no-op em dev, console.log).
    const html = `
      <h2 style="margin:0 0 12px">Novo contato Flow 182</h2>
      <p style="margin:0 0 4px"><b>Nome:</b> ${escape(name)}</p>
      <p style="margin:0 0 4px"><b>Email:</b> ${escape(email)}</p>
      ${company ? `<p style="margin:0 0 4px"><b>Empresa:</b> ${escape(company)}</p>` : ''}
      <p style="margin:0 0 4px"><b>Assunto:</b> ${escape(subject)}</p>
      ${user ? `<p style="margin:0 0 4px"><b>User ID:</b> ${user.id} (logado)</p>` : ''}
      <hr style="margin:16px 0;border:none;border-top:1px solid #ddd" />
      <pre style="white-space:pre-wrap;font:14px/1.5 system-ui">${escape(message)}</pre>
      <p style="margin:16px 0 0;color:#888;font-size:12px">IP: ${escape(ip)} · UA: ${escape(userAgent || '-')}</p>
    `;
    await sendEmail({
      to: SUPPORT_INBOX,
      subject: `[Flow 182] ${subject}`,
      html,
      text: `${name} <${email}>\nAssunto: ${subject}\n\n${message}`,
    });

    return NextResponse.json({ ok: true }, { headers: rateLimitHeaders(rl) });
  } catch (e: any) {
    console.error('[api/contact]', e);
    return NextResponse.json(
      { error: 'Não foi possível enviar agora. Tente novamente.' },
      { status: 500 }
    );
  }
}
