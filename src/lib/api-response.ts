import { NextResponse } from 'next/server';

/**
 * Padrão de resposta de API do Flow182.
 *
 *   { success: true,  data: T }
 *   { success: false, error: string, code?: string }
 *
 * Uso (rotas NOVAS / greenfield):
 *   import { apiOk, apiFail } from '@/lib/api-response';
 *   return apiOk({ projects });
 *   return apiFail('unauthenticated', 401);
 *
 * ────────────────────────────────────────────────────────────────────────
 * ESTRATÉGIA DE TRANSIÇÃO (Phase 03 — DUAL-SHAPE) — IMPORTANTE
 * ────────────────────────────────────────────────────────────────────────
 * O frontend (BuilderClient, DashboardClient, OnboardingClient, etc.) ainda
 * lê chaves "legadas" no top-level do JSON: `{ projects }`, `{ project }`,
 * `{ versions }`, `{ html, reply }`, `{ ok: true }`, `{ logs }`, etc.
 *
 * Migrar tudo para `{ success, data }` num PR só quebraria a UI. Por isso,
 * routes refatoradas na Phase 03 emitem AMBOS os shapes ao mesmo tempo:
 *
 *   {
 *     success: true,
 *     ...legacy,                  // chaves originais no top-level
 *     data: { ...legacy }         // mesma payload sob `data`
 *   }
 *
 * O helper `apiOkLegacy(legacy)` faz exatamente isso. O frontend antigo
 * lê `body.projects` / `body.project` / etc. e funciona; o frontend NOVO
 * (Phase 03b/04) lerá `body.data.projects` / `body.data.project`.
 *
 * Para erros, usamos `apiFail` que já é compatível com o legado: a chave
 * `error: string` continua presente no top-level, e ganha apenas
 * `success: false` e `code`. Frontend antigo que faz `if (body.error)`
 * continua funcionando.
 *
 * Quando todo o frontend estiver lendo `data` (Phase 04), o `apiOkLegacy`
 * pode ser removido e as routes voltarão a usar `apiOk` direto.
 * ────────────────────────────────────────────────────────────────────────
 */

export type ApiSuccess<T> = { success: true; data: T };
export type ApiError = { success: false; error: string; code?: string };
export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export function apiOk<T>(data: T, init?: ResponseInit): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ success: true, data }, init);
}

/**
 * Dual-shape helper. Usado em rotas legadas durante Phase 03.
 *
 * Recebe o objeto "legado" (e.g. `{ projects }`, `{ project, messages, html }`)
 * e devolve `{ success: true, ...legacy, data: opts.data ?? legacy }`.
 * Use `opts.data` quando o legado tiver shape diferente do que queremos
 * expor sob `data` (raro).
 */
export function apiOkLegacy<TLegacy extends Record<string, unknown>>(
  legacy: TLegacy,
  opts?: { headers?: HeadersInit; status?: number; data?: unknown },
): NextResponse {
  const body = {
    success: true as const,
    ...legacy,
    data: opts?.data ?? legacy,
  };
  return NextResponse.json(body, {
    status: opts?.status,
    headers: opts?.headers,
  });
}

export function apiFail(
  error: string,
  status: number = 400,
  opts?: { code?: string; headers?: HeadersInit },
): NextResponse<ApiError> {
  const body: ApiError = { success: false, error };
  if (opts?.code) body.code = opts.code;
  return NextResponse.json(body, { status, headers: opts?.headers });
}

export function apiUnauthenticated(): NextResponse<ApiError> {
  return apiFail('unauthenticated', 401, { code: 'UNAUTHENTICATED' });
}

export function apiBadRequest(message: string): NextResponse<ApiError> {
  return apiFail(message, 400, { code: 'BAD_REQUEST' });
}

export function apiNotFound(message: string = 'not found'): NextResponse<ApiError> {
  return apiFail(message, 404, { code: 'NOT_FOUND' });
}

export function apiRateLimited(
  message: string = 'too many requests',
  headers?: HeadersInit,
): NextResponse<ApiError> {
  return apiFail(message, 429, { code: 'RATE_LIMITED', headers });
}

export function apiServerError(message: string = 'internal error'): NextResponse<ApiError> {
  return apiFail(message, 500, { code: 'SERVER_ERROR' });
}

/**
 * Mapeia uma instância de `BaseAppError` (de `@/lib/errors`) para a resposta
 * HTTP usando shape padrão `{ success: false, error, code }`.
 * Use em catch blocks de route handlers refatorados na Phase 03.
 */
export function apiFromAppError(err: {
  message: string;
  code: string;
  status: number;
}, headers?: HeadersInit): NextResponse<ApiError> {
  return apiFail(err.message, err.status, { code: err.code, headers });
}
