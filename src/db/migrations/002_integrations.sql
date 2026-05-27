-- Integrations: external service connections per user (encrypted tokens).
CREATE TABLE IF NOT EXISTS integrations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,                 -- 'github', 'gitlab', ...
  external_id TEXT,                       -- e.g. github user id (login)
  external_login TEXT,                    -- e.g. github username
  access_token_enc TEXT NOT NULL,         -- AES-256-GCM (iv:tag:ciphertext, base64)
  refresh_token_enc TEXT,
  scopes TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, provider)
);

CREATE INDEX IF NOT EXISTS idx_integrations_user ON integrations(user_id);
CREATE INDEX IF NOT EXISTS idx_integrations_provider ON integrations(provider);

-- Webhook event audit (raw payload kept small via JSONB; useful for debugging triggers).
CREATE TABLE IF NOT EXISTS integration_events (
  id SERIAL PRIMARY KEY,
  integration_id INTEGER REFERENCES integrations(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL,               -- e.g. 'push', 'pull_request', 'issues'
  external_event_id TEXT,                 -- X-GitHub-Delivery
  repo TEXT,
  payload JSONB,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_integration_events_integration ON integration_events(integration_id);
CREATE INDEX IF NOT EXISTS idx_integration_events_received ON integration_events(received_at DESC);
