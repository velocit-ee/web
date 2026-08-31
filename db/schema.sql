-- velocit.ee database schema
-- Run from the app directory as the velocitee OS user:
--   psql -d velocitee -f db/schema.sql
--
-- Idempotent: safe to run on an existing database (uses IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS waitlist (
  id         SERIAL       PRIMARY KEY,
  email      VARCHAR(320) NOT NULL,
  ip_hash    CHAR(64)     NOT NULL,
  source     VARCHAR(255) NOT NULL DEFAULT 'website',
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

  CONSTRAINT waitlist_email_unique UNIQUE (email)
);

CREATE INDEX IF NOT EXISTS idx_waitlist_created_at
  ON waitlist (created_at DESC);

-- Sliding-window counters backing the form rate limits and the /admin
-- failed-login lockout. Mirrors worker/schema.sql so both deployments enforce
-- the same policy with the same data shape. Rows older than 24h are pruned
-- opportunistically on write.
CREATE TABLE IF NOT EXISTS rate_events (
  scope   VARCHAR(32) NOT NULL,
  ip_hash CHAR(64)    NOT NULL,
  ts      BIGINT      NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_events
  ON rate_events (scope, ip_hash, ts);
