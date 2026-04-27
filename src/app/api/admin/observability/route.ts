import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { aggregateRoutes, getRecentRequests } from '@/lib/observability';
import { getQuotaStatus } from '@/lib/aiClient';
import { applyPolicy } from '@/lib/rate-limit-policies';
import { getClientIp } from '@/lib/rate-limit';
import {
  apiOkLegacy,
  apiUnauthenticated,
  apiFail,
} from '@/lib/api-response';
import { withObservability } from '@/lib/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/observability — Phase 05
 *
 * TODO(admin-gate): Today this endpoint allows ANY authenticated user. When
 * a `users.role` column / admin flag is introduced, gate this on it.
 *
 * Response (apiOkLegacy):
 *   { recent: RequestRecord[], aggregates: RouteAggregate[], quota: QuotaStatus }
 */
export async function GET(req: NextRequest) {
  return withObservability(req, async (tag) => {
    const user = await getSessionUser();
    if (!user) return apiUnauthenticated();
    tag.userId = user.id;

    const policy = await applyPolicy('GET /api/admin/observability', {
      userId: user.id,
      ip: getClientIp(req),
    });
    if (!policy.ok) {
      return apiFail(
        `Too many requests, retry in ${policy.resetIn}s`,
        429,
        { code: 'RATE_LIMITED', headers: policy.headers },
      );
    }

    const limit = Number(req.nextUrl?.searchParams.get('limit') ?? 100);
    const recent = getRecentRequests(Number.isFinite(limit) ? limit : 100);
    const aggregates = aggregateRoutes();
    const quota = getQuotaStatus();

    return apiOkLegacy(
      { recent, aggregates, quota },
      { headers: policy.headers },
    );
  });
}
