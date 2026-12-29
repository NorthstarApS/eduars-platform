-- Wave 4: Teacher Remote command cursor. workspace_snapshots.state stays authoritative.
CREATE TABLE IF NOT EXISTS teacher_remote_cursors (
  workspace_id text PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_user_id text NOT NULL,
  seq integer NOT NULL DEFAULT 0,
  last_command jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_teacher_remote_owner
  ON teacher_remote_cursors (owner_user_id);
