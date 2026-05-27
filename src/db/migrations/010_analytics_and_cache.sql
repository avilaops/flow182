-- 010_analytics_and_cache.sql — Funnel analytics + LLM response cache
-- Funnel events: signup, signin, build_started, build_completed, build_failed,
-- credits_low, plan_upgraded, plan_canceled, trial_ended, etc.
CREATE TABLE IF NOT EXISTS analytics_events (
  id          BIGSERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  props       JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_analytics_events_user_time
  ON analytics_events(user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_events_name_time
  ON analytics_events(name, occurred_at DESC);

-- Response cache: identical (model, prompt_hash) within TTL = reuse output.
-- Saves real money on repeat prompts (templates, retries, demo flows).
CREATE TABLE IF NOT EXISTS llm_cache (
  cache_key   TEXT PRIMARY KEY,
  model       TEXT NOT NULL,
  reply       TEXT NOT NULL,
  artifact    TEXT,
  tokens      INTEGER,
  hit_count   INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_llm_cache_expires ON llm_cache(expires_at);
