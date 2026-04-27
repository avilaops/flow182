import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Middleware global de segurança.
 * Aplica headers que protegem contra:
 * - Clickjacking (X-Frame-Options)
 * - MIME sniffing (X-Content-Type-Options)
 * - Referer leakage (Referrer-Policy)
 * - HTTPS downgrade (Strict-Transport-Security em prod)
 * - XSS via inline scripts não autorizados (Content-Security-Policy)
 *
 * Importante: NÃO bloqueia requisições. Apenas decora a resposta.
 *
 * --------------------------------------------------------------
 * POLÍTICA DE AUTENTICAÇÃO (Fase 02 — registro explícito)
 * --------------------------------------------------------------
 * A autenticação é validada PER ROUTE via `getSessionUser()` (rotas
 * legadas) ou via `withAuth()` / `requireUser()` de `@/lib/auth-guard`
 * (rotas novas). Decisão deliberada: o middleware do Next roda em
 * runtime Edge e validar o JWT aqui exigiria importar `jose` para todas
 * as requisições, incluindo assets estáticos. O custo > benefício
 * enquanto cada rota já cobre seu próprio happy/sad path.
 *
 * Rotas PÚBLICAS (não exigem sessão):
 *   - /api/health
 *   - /api/models
 *   - /api/waitlist
 *   - /api/contact                 (usa sessão se houver, mas não exige)
 *   - /api/auth/signin
 *   - /api/auth/signup
 *   - /api/auth/signout
 *   - /api/auth/forgot-password
 *   - /api/auth/reset-password
 *   - /api/onboarding/preview
 *   - /api/onboarding/schema
 *
 * Rotas WEBHOOK (auth via assinatura HMAC, não JWT):
 *   - /api/integrations/github/webhook
 *   - /api/integrations/github/callback   (OAuth callback do provider)
 *
 * Todas as demais rotas em /api/** exigem `getSessionUser()` != null.
 * --------------------------------------------------------------
 */
export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const isProd = process.env.NODE_ENV === 'production';

  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), interest-cohort=()'
  );

  if (isProd) {
    res.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload'
    );
  }

  // CSP relativamente conservadora — Next inlines scripts/styles em build,
  // por isso 'unsafe-inline' continua presente. Em dev permitimos eval para HMR.
  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"} https://cdn.tailwindcss.com`,
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
    `font-src 'self' https://fonts.gstatic.com data:`,
    `img-src 'self' data: blob: https:`,
    `connect-src 'self' https: ${isProd ? '' : 'ws: http://localhost:* ws://localhost:*'}`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
  ].join('; ');
  res.headers.set('Content-Security-Policy', csp);

  return res;
}

export const config = {
  // Aplica em todas as rotas EXCETO assets do Next e arquivos estáticos.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)',
  ],
};
