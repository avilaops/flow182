import { query } from '@/lib/db';

export type LlmLogEntry = {
  userId: number | null;
  projectId: number | null;
  model: string | null;
  promptChars: number;
  responseChars: number;
  tokens: number | null;
  latencyMs: number;
  status: 'ok' | 'rejected' | 'rate_limited' | 'error';
  flags?: string[];
  error?: string | null;
};

export async function logLlmCall(entry: LlmLogEntry): Promise<void> {
  try {
    await query(
      `INSERT INTO llm_logs
        (user_id, project_id, model, prompt_chars, response_chars, tokens, latency_ms, status, flags, error)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        entry.userId,
        entry.projectId,
        entry.model,
        entry.promptChars,
        entry.responseChars,
        entry.tokens,
        entry.latencyMs,
        entry.status,
        entry.flags ?? [],
        entry.error ? entry.error.slice(0, 500) : null,
      ]
    );
  } catch (err) {
    console.error('[llm-log] persist failed:', err);
  }
}

export type LlmLogRow = {
  id: number;
  created_at: string;
  model: string | null;
  prompt_chars: number;
  response_chars: number;
  tokens: number | null;
  latency_ms: number;
  status: string;
  flags: string[] | null;
  error: string | null;
};

export async function listProjectLlmCalls(
  userId: number,
  projectId: number,
  limit = 20,
): Promise<LlmLogRow[]> {
  const cap = Math.min(Math.max(limit, 1), 100);
  // Phase 05: 10s read-through cache (project activity feed is polled by UI).
  const { withCache } = await import('@/lib/cache');
  return withCache(`activity:p${projectId}:u${userId}:l${cap}`, 10, () =>
    query<LlmLogRow>(
      `SELECT id, created_at, model, prompt_chars, response_chars, tokens, latency_ms, status, flags, error
         FROM llm_logs
        WHERE project_id = $1 AND user_id = $2
        ORDER BY created_at DESC
        LIMIT $3`,
      [projectId, userId, cap],
    ),
  );
}
