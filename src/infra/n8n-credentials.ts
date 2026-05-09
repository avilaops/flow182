import 'server-only';

/**
 * n8n Credentials Client
 * 
 * Busca credenciais armazenadas no n8n via API.
 * Usado para acessar secrets como SMTP, API keys, etc.
 */

interface N8nCredential {
  id: string;
  name: string;
  type: string;
  data: Record<string, any>;
}

interface SmtpCredentials {
  host: string;
  port: number;
  user: string;
  password: string;
  secure: boolean;
}

let cachedSmtpCredentials: SmtpCredentials | null | undefined = undefined;

/**
 * Busca credenciais SMTP do n8n
 */
export async function getSmtpCredentials(): Promise<SmtpCredentials | null> {
  // Cache em memória (evita múltiplas chamadas HTTP)
  if (cachedSmtpCredentials !== undefined) {
    return cachedSmtpCredentials;
  }

  const n8nUrl = process.env.N8N_URL;
  const n8nApiKey = process.env.N8N_API_KEY;

  if (!n8nUrl || !n8nApiKey) {
    console.warn('[n8n] N8N_URL ou N8N_API_KEY não configurado - SMTP desabilitado');
    cachedSmtpCredentials = null;
    return null;
  }

  try {
    // Busca todas as credenciais
    const response = await fetch(`${n8nUrl}/api/v1/credentials`, {
      headers: {
        'X-N8N-API-KEY': n8nApiKey,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      console.error(`[n8n] Erro ao buscar credenciais: ${response.status} ${response.statusText}`);
      cachedSmtpCredentials = null;
      return null;
    }

    const credentials: { data: N8nCredential[] } = await response.json();

    // Busca credencial SMTP (nome: smtp_production)
    const smtpCred = credentials.data.find(
      (c) => c.type === 'smtp' && c.name === 'smtp_production'
    );

    if (!smtpCred) {
      console.warn('[n8n] Credencial "smtp_production" não encontrada');
      cachedSmtpCredentials = null;
      return null;
    }

    // Busca os dados completos da credencial (incluindo password)
    const credResponse = await fetch(`${n8nUrl}/api/v1/credentials/${smtpCred.id}`, {
      headers: {
        'X-N8N-API-KEY': n8nApiKey,
        'Content-Type': 'application/json',
      },
    });

    if (!credResponse.ok) {
      console.error(`[n8n] Erro ao buscar detalhes da credencial SMTP: ${credResponse.status}`);
      cachedSmtpCredentials = null;
      return null;
    }

    const credData: { data: N8nCredential } = await credResponse.json();
    const data = credData.data.data;

    const smtpConfig: SmtpCredentials = {
      host: data.host || 'smtp.porkbun.com',
      port: Number(data.port) || 587,
      user: data.user || '',
      password: data.password || '',
      secure: data.secure === true || Number(data.port) === 465,
    };

    if (!smtpConfig.user || !smtpConfig.password) {
      console.warn('[n8n] Credencial SMTP incompleta (falta user ou password)');
      cachedSmtpCredentials = null;
      return null;
    }

    cachedSmtpCredentials = smtpConfig;
    console.log(`[n8n] SMTP configurado: ${smtpConfig.user}@${smtpConfig.host}:${smtpConfig.port}`);
    return smtpConfig;
  } catch (error: any) {
    console.error('[n8n] Erro ao buscar credenciais SMTP:', error.message);
    cachedSmtpCredentials = null;
    return null;
  }
}

/**
 * Limpa o cache de credenciais (útil para testes)
 */
export function clearCredentialsCache() {
  cachedSmtpCredentials = undefined;
}
