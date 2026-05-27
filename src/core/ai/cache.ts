import 'server-only';
import { createHash } from 'node:crypto';
import { query, queryOne } from '@/infra/db';

/**
 * Simple LLM response cache.
 *
 * Key formula: SHA-256 of model + JSON of normalized messages + structured-context tags
 * (templateId, blockIds, schemaSql). Same inputs => same key => same output.
 *
 * Used to skip redundant LLM calls (retries, repeat templates, hot paths in onboarding/demo).
 * Default TTL: 24h. Caller can disable per-request by passing cache=false in API.
 */

export type CacheKeyInput = {
  model: string;
  messages: Array<{ role: string; content: string }>;
  templateId?: string | null;
  blockIds?: string[] | null;
  schemaSql?: string | null;
};

export function buildCacheKey(input: CacheKeyInput): string {
  // Normalize: trim message content, ignore role-internal whitespace differences,
  // sort blockIds to make order-independent.
  const normalized = {
    m: input.model.trim().toLowerCase(),
    msg: input.messages.map((x) => ({
      r: x.role,
      c: (x.content || '').replace(/\s+/g, ' ').trim(),
    })),
    t: input.templateId || '',
    b: [...(input.blockIds || [])].sort(),
    s: (input.schemaSql || '').replace(/\s+/g, ' ').trim(),
  };
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

export type CachedReply = {
  reply: string;
  artifact: string | null;
  tokens: number | null;
  hitCount: number;
};

export async function getCachedReply(key: string): Promise<CachedReply | null> {
  try {
    const row = await queryOne<{
      reply: string;
      artifact: string | null;
      tokens: number | null;
      hit_count: number;
    }>(
      `SELECT reply, artifact, tokens, hit_count
         FROM llm_cache
        WHERE cache_key=$1 AND expires_at > NOW()`,
      [key]
    );
    if (!row) return null;
    // Bump hit counter (best-effort, fire-and-forget).
    void query(
      `UPDATE llm_cache SET hit_count = hit_count + 1 WHERE cache_key=$1`,
      [key]
    ).catch(() => {});
    return {
      reply: row.reply,
      artifact: row.artifact,
      tokens: row.tokens,
      hitCount: row.hit_count + 1,
    };
  } catch (e: any) {
    console.warn('[llm-cache] read failed:', e?.message || e);
    return null;
  }
}

export async function setCachedReply(
  key: string,
  data: {
    model: string;
    reply: string;
    artifact?: string | null;
    tokens?: number | null;
    ttlSeconds?: number;
  }
): Promise<void> {
  const ttl = data.ttlSeconds ?? 24 * 60 * 60; // 24h default
  try {
    await query(
      `INSERT INTO llm_cache (cache_key, model, reply, artifact, tokens, expires_at)
       VALUES ($1, $2, $3, $4, $5, NOW() + ($6::int || ' seconds')::interval)
       ON CONFLICT (cache_key) DO UPDATE
         SET reply=EXCLUDED.reply,
             artifact=EXCLUDED.artifact,
             tokens=EXCLUDED.tokens,
             expires_at=EXCLUDED.expires_at`,
      [key, data.model, data.reply, data.artifact ?? null, data.tokens ?? null, ttl]
    );
  } catch (e: any) {
    console.warn('[llm-cache] write failed:', e?.message || e);
  }
}

/** Best-effort cleanup of expired entries. Call from a cron or boot. */
export async function purgeExpired(): Promise<number> {
  try {
    const res = await query<{ id: number }>(
      `DELETE FROM llm_cache WHERE expires_at <= NOW() RETURNING cache_key AS id`,
      []
    );
    return res.length;
  } catch {
    return 0;
  }
}
