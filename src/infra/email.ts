import nodemailer, { type Transporter } from 'nodemailer';
import { getSmtpCredentials } from './n8n-credentials';

type Mail = { to: string; subject: string; html: string; text: string };

const g = globalThis as unknown as { __mailer?: Transporter | null; __mailerInitialized?: boolean };

async function getTransporter(): Promise<Transporter | null> {
  // Se já tentou inicializar, retorna o cached
  if (g.__mailerInitialized) return g.__mailer || null;

  // Marca como inicializado
  g.__mailerInitialized = true;

  // Tenta buscar credenciais do n8n primeiro
  const n8nCreds = await getSmtpCredentials();
  
  if (n8nCreds) {
    console.log('[email] Usando credenciais SMTP do n8n');
    g.__mailer = nodemailer.createTransport({
      host: n8nCreds.host,
      port: n8nCreds.port,
      secure: n8nCreds.secure,
      auth: { 
        user: n8nCreds.user, 
        pass: n8nCreds.password 
      },
    });
    return g.__mailer;
  }

  // Fallback: usar variáveis de ambiente diretas (legacy)
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  
  if (!host || !user || !pass) {
    console.warn('[email] SMTP não configurado (nem n8n nem env vars)');
    g.__mailer = null;
    return null;
  }

  console.log('[email] Usando credenciais SMTP de variáveis de ambiente (legacy)');
  g.__mailer = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  return g.__mailer;
}

export async function sendEmail(mail: Mail): Promise<void> {
  const t = await getTransporter();
  const from = process.env.SMTP_FROM || 'no-reply@flow182.local';
  
  if (!t || process.env.NODE_ENV !== 'production') {
    console.log('\n[email:dev] -----------------------------');
    console.log(`  to:      ${mail.to}`);
    console.log(`  subject: ${mail.subject}`);
    console.log(`  text:    ${mail.text}`);
    console.log('--------------------------------------------\n');
    if (!t) return;
  }
  
  try {
    await t.sendMail({ 
      from, 
      to: mail.to, 
      subject: mail.subject, 
      html: mail.html, 
      text: mail.text 
    });
    console.log(`[email] Email enviado para ${mail.to}`);
  } catch (err) {
    console.error('[email] send failed:', err);
  }
}
