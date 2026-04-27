// Email format validation (RFC 5322 simplified) and normalization.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email) && email.length <= 254;
}

export function isValidPassword(pw: unknown): pw is string {
  return typeof pw === 'string' && pw.length >= 6 && pw.length <= 200;
}

export function sanitizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const n = raw.trim().slice(0, 80);
  return n || null;
}

/**
 * Coage `input` para string sanitizada:
 *   - rejeita não-strings (lança Error)
 *   - faz trim
 *   - remove caracteres de controle (`\x00-\x1F` e `\x7F`),
 *     preservando `\n` e `\t`
 *   - aplica `maxLen` (default 1000)
 *
 * Use sempre antes de gravar texto vindo do usuário em DB ou e-mail.
 */
export function sanitizeText(input: unknown, maxLen: number = 1000): string {
  if (typeof input !== 'string') {
    throw new Error('sanitizeText: expected string');
  }
  // eslint-disable-next-line no-control-regex
  const stripped = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  const trimmed = stripped.trim();
  if (trimmed.length > maxLen) return trimmed.slice(0, maxLen);
  return trimmed;
}

/**
 * Sanitiza e valida um e-mail.
 * Lança Error com mensagem `invalid_email` quando inválido.
 */
export function sanitizeEmail(input: unknown): string {
  const email = normalizeEmail(input);
  if (!email || !isValidEmail(email)) {
    throw new Error('invalid_email');
  }
  return email;
}

/**
 * Converte `s` em `number` positivo (>0) ou `null`.
 * Aceita `string` numérica ou `number`. Qualquer outra coisa retorna `null`.
 *
 * Centraliza a lógica antes duplicada inline em várias rotas
 * (ex: `src/app/api/projects/[id]/...`).
 */
export function parseId(s: unknown): number | null {
  if (typeof s === 'number') {
    return Number.isFinite(s) && s > 0 && Number.isInteger(s) ? s : null;
  }
  if (typeof s !== 'string') return null;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && Number.isInteger(n) ? n : null;
}
