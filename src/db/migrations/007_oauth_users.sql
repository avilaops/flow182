-- 007_oauth_users.sql — Phase 09.5 (Sign in with GitHub)
-- Allow OAuth-only users (no password) and link GitHub identity

-- Make password_hash optional (OAuth users have no password)
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

-- Link to GitHub identity
ALTER TABLE users ADD COLUMN IF NOT EXISTS github_id BIGINT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS github_login TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_github_id ON users(github_id) WHERE github_id IS NOT NULL;
