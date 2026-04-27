import 'server-only';
import type { SessionUser } from '@/modules/auth';

/**
 * Email-based admin whitelist (comma-separated).
 * Reads FLOW182_ADMIN_EMAILS (preferred, prefixed) and falls back to ADMIN_EMAILS.
 * Cheap: no schema migration needed. Promote users by editing .env / GitHub Vars.
 */
function getAdminEmails(): string[] {
  const raw =
    process.env.FLOW182_ADMIN_EMAILS ||
    process.env.ADMIN_EMAILS ||
    '';
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdmin(user: SessionUser | null): boolean {
  if (!user) return false;
  return getAdminEmails().includes(user.email.toLowerCase());
}
