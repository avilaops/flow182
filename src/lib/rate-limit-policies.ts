import 'server-only';
import { rateLimit, rateLimitHeaders, type RateLimitResult } from './rate-limit';

/**
 * rate-limit-policies.ts — Phase 05
 *
 * Centralized per-endpoint rate-limit policies. Each policy can constrain
 * by user, by IP, or both ("compound"). `applyPolicy()` walks every defined
 * dimension; the FIRST blocking dimension determines the 429 response.
 *
 * Backward compatibility: the legacy `rateLimit(key, max, windowSec)` calls
 * scattered across routes still work and are NOT removed. Routes can
 * migrate one at a time.
 */

export type Bucket = { limit: number; windowMs: number };

export type RateLimitPolicy = {
  perUser?: Bucket;
  perIp?: Bucket;
  /** Optional compound dimension (e.g. user+endpoint+resource). */
  perCompound?: Bucket;
};

export type PolicyKey =
  | 'POST /api/build'
  | 'POST /api/onboarding'
  | 'POST /api/projects'
  | 'POST /api/projects/[id]/rebuild'
  | 'POST /api/projects/[id]/duplicate'
  | 'POST /api/projects/[id]/versions/[versionId]/revert'
  | 'GET /api/admin/observability';

export const RATE_LIMIT_POLICIES: Record<PolicyKey, RateLimitPolicy> = {
  'POST /api/build':                                       { perUser: { limit: 30, windowMs: 60_000 }, perIp: { limit: 60, windowMs: 60_000 } },
  'POST /api/onboarding':                                  { perUser: { limit: 10, windowMs: 60_000 } },
  'POST /api/projects':                                    { perUser: { limit: 20, windowMs: 3_600_000 } },
  'POST /api/projects/[id]/rebuild':                       { perUser: { limit: 10, windowMs: 60_000 } },
  'POST /api/projects/[id]/duplicate':                     { perUser: { limit: 30, windowMs: 60_000 } },
  'POST /api/projects/[id]/versions/[versionId]/revert':   { perUser: { limit: 20, windowMs: 60_000 } },
  'GET /api/admin/observability':                          { perUser: { limit: 60, windowMs: 60_000 } },
};

export type ApplyPolicyResult =
  | { ok: true; headers: Record<string, string> }
  | { ok: false; headers: Record<string, string>; resetIn: number; dimension: 'user' | 'ip' | 'compound' };

function bucketKey(policy: PolicyKey, dim: string, id: string | number): string {
  // Stable, scoped key: "policy|dim|id". The policy string contains spaces
  // and slashes — that's fine, rate_limits.key is just a varchar.
  return `${policy}|${dim}|${id}`;
}

function windowSec(b: Bucket): number {
  return Math.max(1, Math.floor(b.windowMs / 1000));
}

/**
 * Apply every defined dimension of a policy. Returns `{ ok: false }` on the
 * first blocked dimension. Headers are derived from the most-restrictive
 * (i.e. blocking) bucket; on success, headers reflect the user bucket if
 * present, else the ip bucket, else the compound bucket.
 *
 * Caller is expected to:
 *   if (!result.ok) return apiFail(`Too many requests, retry in ${result.resetIn}s`, 429, { code: 'RATE_LIMITED', headers: result.headers });
 */
export async function applyPolicy(
  policyKey: PolicyKey,
  ctx: { userId?: number | null; ip?: string | null; compoundId?: string | null },
): Promise<ApplyPolicyResult> {
  const policy = RATE_LIMIT_POLICIES[policyKey];
  if (!policy) return { ok: true, headers: {} };

  const checks: Array<{ dim: 'user' | 'ip' | 'compound'; key: string; bucket: Bucket }> = [];
  if (policy.perUser && ctx.userId != null) {
    checks.push({ dim: 'user', key: bucketKey(policyKey, 'u', ctx.userId), bucket: policy.perUser });
  }
  if (policy.perIp && ctx.ip) {
    checks.push({ dim: 'ip', key: bucketKey(policyKey, 'ip', ctx.ip), bucket: policy.perIp });
  }
  if (policy.perCompound && ctx.compoundId) {
    checks.push({ dim: 'compound', key: bucketKey(policyKey, 'c', ctx.compoundId), bucket: policy.perCompound });
  }

  let firstHeaders: Record<string, string> = {};
  for (const c of checks) {
    let r: RateLimitResult;
    try {
      r = await rateLimit(c.key, c.bucket.limit, windowSec(c.bucket));
    } catch {
      // FAIL-OPEN: storage failure should not nuke production traffic.
      continue;
    }
    if (!r.ok) {
      return {
        ok: false,
        headers: { ...rateLimitHeaders(r), 'Retry-After': String(r.resetIn) },
        resetIn: r.resetIn,
        dimension: c.dim,
      };
    }
    if (!Object.keys(firstHeaders).length) firstHeaders = rateLimitHeaders(r);
  }

  return { ok: true, headers: firstHeaders };
}
