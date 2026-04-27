import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  getCurrentAccount,
  updateProfile,
  deleteAccount,
} from '@/lib/services/userService';
import { BaseAppError } from '@/lib/errors';
import { rateLimit, rateLimitHeaders } from '@/lib/rate-limit';
import {
  apiOkLegacy,
  apiUnauthenticated,
  apiFail,
  apiFromAppError,
  apiServerError,
} from '@/lib/api-response';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();
  const { user: u, stats } = await getCurrentAccount(user);
  return apiOkLegacy({ user: u, stats });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();

  // Limita PATCHs (avatar grande, troca de senha) a 30/h por usuário.
  const rl = await rateLimit(`account:patch:${user.id}`, 30, 3600);
  if (!rl.ok) {
    return apiFail(
      `Muitas alterações. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.`,
      429,
      { code: 'RATE_LIMITED', headers: rateLimitHeaders(rl) },
    );
  }

  const body = await req.json().catch(() => ({}));
  try {
    await updateProfile(user.id, body);
    return apiOkLegacy({ ok: true });
  } catch (e) {
    if (e instanceof BaseAppError) return apiFromAppError(e);
    throw e;
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return apiUnauthenticated();

  // Brute-force guard: 5 tentativas de excluir conta por hora.
  const rl = await rateLimit(`account-delete:${user.id}`, 5, 3600);
  if (!rl.ok) {
    return apiFail(
      `Muitas tentativas. Tente novamente em ${Math.ceil(rl.resetIn / 60)} min.`,
      429,
      { code: 'RATE_LIMITED', headers: rateLimitHeaders(rl) },
    );
  }

  const body = await req.json().catch(() => ({}));
  try {
    await deleteAccount(user, body);
    return apiOkLegacy({ ok: true });
  } catch (e: any) {
    if (e instanceof BaseAppError) return apiFromAppError(e);
    console.error('[api/account/delete]', e);
    return apiServerError('Não foi possível apagar a conta agora. Tente novamente.');
  }
}
