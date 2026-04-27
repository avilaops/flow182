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
