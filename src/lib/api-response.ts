import { NextResponse } from 'next/server';

/**
 * Padrão de resposta de API do Flow182.
 *
 *   { success: true,  data: T }
 *   { success: false, error: string, code?: string }
 *
 * Uso:
 *   import { apiOk, apiFail } from '@/lib/api-response';
 *   return apiOk({ projects });
 *   return apiFail('unauthenticated', 401);
 *
 * Rotas LEGADAS (criadas antes deste helper) ainda retornam shapes
 * variados como { ok: true }, { error }, { project }, { projects }, etc.
 * Manter compatibilidade até refator coordenado com frontend (Fase 02).
 *
 * Rotas NOVAS devem usar apiOk / apiFail.
 */

export type ApiSuccess<T> = { success: true; data: T };
export type ApiError = { success: false; error: string; code?: string };
export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export function apiOk<T>(data: T, init?: ResponseInit): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ success: true, data }, init);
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
