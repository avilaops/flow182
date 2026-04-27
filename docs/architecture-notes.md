# Flow182 — Architecture Notes (Phase 05)

Reference document for operators / future contributors. Covers what is
stateless, what is in-memory, what assumes a single Node process, and how
to scale or swap components horizontally without rewriting routes.

---

## 1. Stateless guarantees

The Next.js process is **stateless w.r.t. user sessions and auth**:

- Sessions are stored as JWT-signed cookies (`src/lib/auth.ts`). No
  in-memory session map, no sticky sessions required.
- Every request re-validates the JWT and re-loads `SessionUser` from
  Postgres. Reissuing the cookie is idempotent.
- `requireUser()` / `withAuth()` / `withPublic()` (`src/lib/auth-guard.ts`)
  are the ONLY supported entry points for new routes.

The DB (`src/lib/db.ts`) is the source of truth for everything user-facing:
projects, chat messages, project files, llm_logs, integrations, password
reset tokens, rate-limit hits.

## 2. In-memory components (single-process only)

The following live in process memory and are **best-effort**. They MUST be
moved to Redis (or equivalent) before running >1 instance.

| Component | File | Scope | Eviction |
|---|---|---|---|
| Cache (default) | `src/lib/cache.ts` MemoryCache | per process | TTL via setTimeout |
| Observability buffer | `src/lib/observability.ts` | per process | ring of 500 |
| AI quota snapshot | `src/lib/aiClient.ts` per-driver field | per process | overwritten on each upstream call |

Rate-limit storage is **already in Postgres** (`rate_limits` table via
`src/lib/rate-limit.ts`), so multi-instance rate limiting works today.
Observability and cache are the two pieces that block horizontal scale.

## 3. Horizontal scaling caveats

Before going to N>1 instances:

1. **Cache** — set `CACHE_DRIVER=redis` and implement `RedisCache` in
   `src/lib/cache.ts`. The interface is intentionally compatible with
   `ioredis`. Read-through callers (`withCache`) need no code change.
2. **Observability buffer** — replace `pushRecord` / `getRecentRequests`
   with Redis Streams or LIST + LTRIM. Or pipe to a SaaS log sink (Datadog,
   Logtail) and remove the buffer entirely. Routes using `withObservability`
   need no change.
3. **Rate limit** — already Postgres-backed, OK as-is. Optional: switch to
   Redis for sub-ms reads under heavy load (hot loops on `/api/build`).

## 4. Multi-tenant readiness

Today every owned resource carries a `user_id` FK and queries always
include `WHERE user_id=$1`. Isolation is at the **row level**.

There is **no `tenant_id` column** anywhere yet. When Flow182 needs to
support orgs/teams/workspaces, the recommended migration is:

```sql
-- 005_tenancy.sql (sketch — NOT applied)
CREATE TABLE tenants (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  slug        TEXT UNIQUE NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users      ADD COLUMN tenant_id INT REFERENCES tenants(id);
ALTER TABLE projects   ADD COLUMN tenant_id INT REFERENCES tenants(id);
ALTER TABLE llm_logs   ADD COLUMN tenant_id INT REFERENCES tenants(id);

CREATE INDEX projects_tenant_user_idx ON projects (tenant_id, user_id);
CREATE INDEX llm_logs_tenant_idx     ON llm_logs (tenant_id, created_at DESC);
```

Then `SessionUser` gains `tenantId` and every WHERE clause becomes
`WHERE tenant_id=$1 AND user_id=$2`. The service layer
(`src/lib/services/*.ts`) is the only place that needs changes — routes
already delegate to services.

## 5. AI provider swap

Selected by `AI_CLIENT_DRIVER` env (`src/lib/aiClient.ts`):

| Value | Driver | Status |
|---|---|---|
| `ollama` (default) | OllamaDriver (Gemma via Ollama Cloud/local) | production |
| `mock` | MockDriver | tests / dev offline |
| `platform` | PlatformDriver | stub — throws `platform_driver_not_yet_implemented` |

When the external Flow182 Platform comes online, only `PlatformDriver`
needs to be filled in. `aiClient.runLLM/queryRAG/runMCP/getTemplates/
getTechnologies` is the entire API surface; routes already go through it.

Quota: `aiClient.getQuotaStatus()` returns a `{ remaining, limit, resetAt }`
snapshot per driver. `OllamaDriver` returns nulls (Ollama has no quota).
`PlatformDriver` is wired to consume `X-RateLimit-*` headers from upstream
(`updateQuotaFromHeaders`).

## 6. DB connection pooling

Single process-wide `pg.Pool` (`src/lib/db.ts`):

- `max: 10` clients per Node process
- `idleTimeoutMillis: 30000`
- `connectionTimeoutMillis: 2000`

Cached on `globalThis.__flowPool` so Next.js HMR doesn't leak pools in dev.
For N processes, divide `max` by N to stay under Postgres `max_connections`.

## 7. Rate-limit policies

Centralized in `src/lib/rate-limit-policies.ts`. Routes can opt in to the
declarative policy via `applyPolicy('POST /api/build', { userId, ip })`.
Legacy ad-hoc `rateLimit('build:user:42', 30, 60)` calls still work and
are NOT removed — migrate one route at a time.

## 8. Env vars introduced in Phase 05

| Var | Default | Purpose |
|---|---|---|
| `CACHE_DRIVER` | `memory` | `memory` (in-process Map) or `redis` (stub today) |
| `AI_CLIENT_DRIVER` | `ollama` | `ollama` \| `mock` \| `platform` (added in Phase 04) |

No new secrets. No breaking config.
