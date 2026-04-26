import nodemailer, { type Transporter } from 'nodemailer';

type Mail = { to: string; subject: string; html: string; text: string };

const g = globalThis as unknown as { __mailer?: Transporter | null };

function getTransporter(): Transporter | null {
  if (g.__mailer !== undefined) return g.__mailer;
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) {
    g.__mailer = null;
    return null;
  }
  g.__mailer = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return g.__mailer;
}

export async function sendEmail(mail: Mail): Promise<void> {
  const t = getTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@flow182.local';
  if (!t || process.env.NODE_ENV !== 'production') {
    console.log('\n[email:dev] -----------------------------');
    console.log(`  to:      ${mail.to}`);
    console.log(`  subject: ${mail.subject}`);
    console.log(`  text:    ${mail.text}`);
    console.log('--------------------------------------------\n');
    if (!t) return;
  }
  try {
    await t.sendMail({ from, to: mail.to, subject: mail.subject, html: mail.html, text: mail.text });
  } catch (err) {
    console.error('[email] send failed:', err);
  }
}
