import 'server-only';
import type { NextRequest } from 'next/server';
import { getSessionUser, type SessionUser } from './auth';
import {
  apiUnauthenticated,
  apiRateLimited,
  apiServerError,
  type ApiError,
} from './api-response';
import { rateLimit, rateLimitHeaders, type RateLimitResult } from './rate-limit';
import { NextResponse } from 'next/server';
import { BaseAppError } from './errors';

/**
 * auth-guard.ts — Phase 02 (Padronização de Autenticação)
 *
 * MIGRATION POLICY
 * ----------------
 * Rotas LEGADAS (criadas antes desta fase) chamam diretamente
 * `getSessionUser()` de '@/lib/auth' e devolvem 401 manualmente
 * com shape `{ error: 'unauthenticated' }`. Para evitar regressões
 * no frontend, esses arquivos NÃO foram refatorados nesta fase.
 *
 * Rotas NOVAS devem usar APENAS este módulo:
 *   - `requireUser()`  → throws AuthError quando não há sessão
 *   - `withAuth()`     → wrapper para route handlers
 *   - `withRateLimit()`→ wrapper que aplica rate-limit + headers
 *
 * Quando uma rota legada for tocada por outro motivo, aproveite
 * para migrar para `withAuth` + `apiOk` / `apiFail`.
 */

/**
 * Erro tipado lançado por `requireUser()` quando a request não tem
 * sessão válida. Carrega `code` e `status` HTTP esperados, para que
 * camadas superiores possam mapear sem inspecionar a string da mensagem.
 */
export class AuthError extends BaseAppError {
  public readonly code: 'UNAUTHENTICATED' | 'FORBIDDEN';

  constructor(code: 'UNAUTHENTICATED' | 'FORBIDDEN' = 'UNAUTHENTICATED', message?: string) {
    const status = code === 'UNAUTHENTICATED' ? 401 : 403;
    super(code, message ?? code.toLowerCase(), status);
    this.name = 'AuthError';
    this.code = code;
  }
}

/**
 * Garante que existe uma sessão válida e retorna o `SessionUser`.
 * Use sempre que precisar do usuário autenticado dentro de rotas novas.
 *
 * @throws {AuthError} com `code='UNAUTHENTICATED'` quando não há sessão.
 */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthError('UNAUTHENTICATED');
  return user;
}

/**
 * Wrapper que injeta o usuário autenticado em um handler de rota.
 *
 * Exemplo:
 *   export const GET = withAuth(async (user, req: NextRequest) => {
 *     return apiOk({ id: user.id });
 *   });
 *
 * Em caso de sessão ausente, devolve `apiUnauthenticated()` (401 padrão).
 * Em caso de erro inesperado, devolve `apiServerError()` (500) e loga.
 */
export function withAuth<TArgs extends unknown[], TRet>(
  handler: (user: SessionUser, ...args: TArgs) => Promise<TRet>,
): (...args: TArgs) => Promise<TRet | NextResponse<ApiError>> {
  return async (...args: TArgs) => {
    try {
      const user = await requireUser();
      return await handler(user, ...args);
    } catch (e) {
      if (e instanceof AuthError) {
        return apiUnauthenticated();
      }
      console.error('[withAuth] unexpected error', e);
      return apiServerError();
    }
  };
}

export type RateLimitOpts = {
  /** Janela em segundos. */
  windowSec: number;
  /** Máximo de hits permitidos na janela. */
  max: number;
};

/**
 * Wrapper que aplica rate-limit antes de executar o handler.
 *
 * `keyFn` recebe o primeiro argumento do handler (tipicamente `NextRequest`)
 * e devolve a chave de rate-limit (ex: `auth:signin:ip:1.2.3.4`).
 *
 * Em caso de bloqueio devolve 429 + headers `X-RateLimit-*` e `Retry-After`.
 *
 * Exemplo:
 *   export const POST = withRateLimit(
 *     (req) => `signin:ip:${getClientIp(req)}`,
 *     { max: 10, windowSec: 300 },
 *     async (req: NextRequest) => apiOk({ ok: true }),
 *   );
 */
export function withRateLimit<TArgs extends [NextRequest, ...unknown[]], TRet>(
  keyFn: (...args: TArgs) => string,
  opts: RateLimitOpts,
  handler: (...args: TArgs) => Promise<TRet>,
): (...args: TArgs) => Promise<TRet | NextResponse<ApiError>> {
  return async (...args: TArgs) => {
    const key = keyFn(...args);
    let rl: RateLimitResult;
    try {
      rl = await rateLimit(key, opts.max, opts.windowSec);
    } catch (e) {
      console.error('[withRateLimit] rate-limit storage error', e);
      // Em caso de falha do backend de RL, prefira FAIL-OPEN para não derrubar produção.
      return handler(...args);
    }
    if (!rl.ok) {
      const headers: Record<string, string> = {
        ...rateLimitHeaders(rl),
        'Retry-After': String(rl.resetIn),
      };
      return apiRateLimited('too many requests', headers);
    }
    return handler(...args);
  };
}
