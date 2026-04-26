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
