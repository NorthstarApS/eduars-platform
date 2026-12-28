-- Track 1, phase 2: additive columns for controlled mail retry, order-scoped SkoleABC refunds
-- and organization invites that do not reveal whether an account exists.

-- Mail: dedupe, retry schedule, expiry and an encrypted payload that only lives until delivery is settled.
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS dedupe_hash text;
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS next_attempt_at timestamptz;
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS payload_encrypted text;
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS recipient_known boolean NOT NULL DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mail_outbox_dedupe
  ON mail_outbox (dedupe_hash) WHERE dedupe_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_mail_outbox_pending
  ON mail_outbox (next_attempt_at) WHERE status IN ('queued', 'retry', 'sending');

-- SkoleABC: a refund must be able to point at exactly one purchase.
ALTER TABLE product_grants ADD COLUMN IF NOT EXISTS order_ref text;
ALTER TABLE product_grants ADD COLUMN IF NOT EXISTS source_event_id text;
ALTER TABLE webhook_receipts ADD COLUMN IF NOT EXISTS outcome text;

CREATE INDEX IF NOT EXISTS idx_product_grants_order
  ON product_grants (product_code, order_ref) WHERE order_ref IS NOT NULL;

-- Organizations: every invited address is stored the same way, with or without an account.
CREATE TABLE IF NOT EXISTS organization_invites (
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  invited_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  PRIMARY KEY (organization_id, email)
);
CREATE INDEX IF NOT EXISTS idx_organization_invites_email
  ON organization_invites (email) WHERE accepted_at IS NULL;
