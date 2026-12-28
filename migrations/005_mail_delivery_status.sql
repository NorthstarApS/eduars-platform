-- P0.3: Additive delivery-status columns for transactional system mails in mail_outbox
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS template text NOT NULL DEFAULT 'generic';
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'local';
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'local_sink';
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS provider_message_id text;
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 1;
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS last_error text;
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS sent_at timestamptz;
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_mail_outbox_to_created ON mail_outbox (to_email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mail_outbox_status_created ON mail_outbox (status, created_at DESC);
