import 'server-only';
import type { SessionUser } from '@/modules/auth';

/**
 * Email-based admin whitelist via env var ADMIN_EMAILS (comma-separated).
 * Cheap: no schema migration needed. Promote users by editing .env.
 */
function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdmin(user: SessionUser | null): boolean {
  if (!user) return false;
  return getAdminEmails().includes(user.email.toLowerCase());
}
