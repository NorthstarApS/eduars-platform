-- Guest-to-account migration receipts. Idempotent retries reuse the same key.

CREATE TABLE IF NOT EXISTS guest_migrations (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  guest_fingerprint text NOT NULL,
  result_revision integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_guest_migrations_workspace ON guest_migrations(workspace_id);
