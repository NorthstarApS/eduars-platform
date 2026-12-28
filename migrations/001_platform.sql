-- Eduars platform schema v1. Better Auth tables are applied separately by getMigrations.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organizations (
  id text PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('personal', 'school', 'institution')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS memberships (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  organization_id text NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, organization_id)
);

CREATE TABLE IF NOT EXISTS membership_roles (
  membership_id text NOT NULL REFERENCES memberships(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN (
    'guest', 'teacher', 'parent', 'student',
    'institution_member', 'institution_admin',
    'content_creator', 'platform_admin'
  )),
  PRIMARY KEY (membership_id, role)
);

CREATE TABLE IF NOT EXISTS workspaces (
  id text PRIMARY KEY,
  owner_user_id text NOT NULL,
  organization_id text REFERENCES organizations(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('teacher', 'parent', 'institution')),
  title text NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS classes (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS students (
  id text PRIMARY KEY,
  class_id text NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS boards (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  active_page integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS board_pages (
  id text PRIMARY KEY,
  board_id text NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  background text NOT NULL DEFAULT 'chalk'
);

CREATE TABLE IF NOT EXISTS board_widgets (
  id text PRIMARY KEY,
  page_id text NOT NULL REFERENCES board_pages(id) ON DELETE CASCADE,
  type text NOT NULL,
  x double precision NOT NULL,
  y double precision NOT NULL,
  w double precision NOT NULL,
  h double precision NOT NULL,
  z integer NOT NULL DEFAULT 1,
  data jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS lessons (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lesson_steps (
  id text PRIMARY KEY,
  lesson_id text NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  tool_id text NOT NULL,
  title text NOT NULL,
  minutes integer NOT NULL DEFAULT 5
);

CREATE TABLE IF NOT EXISTS quizzes (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  template boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id text PRIMARY KEY,
  quiz_id text NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  prompt text NOT NULL,
  options jsonb NOT NULL,
  correct integer NOT NULL,
  seconds integer NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS reading_books (
  id text PRIMARY KEY,
  class_id text NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  title text NOT NULL,
  author text NOT NULL DEFAULT '',
  pages integer NOT NULL DEFAULT 0,
  color text NOT NULL DEFAULT '#2563eb',
  month text NOT NULL DEFAULT '',
  reader text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS reading_goals (
  class_id text PRIMARY KEY REFERENCES classes(id) ON DELETE CASCADE,
  goal integer NOT NULL DEFAULT 25
);

CREATE TABLE IF NOT EXISTS seating_layouts (
  class_id text PRIMARY KEY REFERENCES classes(id) ON DELETE CASCADE,
  cols integer NOT NULL DEFAULT 5,
  rows integer NOT NULL DEFAULT 4,
  desks jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS group_sets (
  class_id text PRIMARY KEY REFERENCES classes(id) ON DELETE CASCADE,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS walls (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  class_id text REFERENCES classes(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'Klassevæg'
);

CREATE TABLE IF NOT EXISTS wall_notes (
  id text PRIMARY KEY,
  wall_id text NOT NULL REFERENCES walls(id) ON DELETE CASCADE,
  text text NOT NULL,
  color text NOT NULL,
  author text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resources (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS assets (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  object_key text NOT NULL,
  content_type text NOT NULL,
  byte_size integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS numio_configs (
  workspace_id text PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS preferences (
  user_id text PRIMARY KEY,
  theme text NOT NULL DEFAULT 'studio',
  ui_lang text NOT NULL DEFAULT 'da',
  mode text NOT NULL DEFAULT 'studio',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id text NOT NULL,
  tool_id text NOT NULL,
  PRIMARY KEY (user_id, tool_id)
);

CREATE TABLE IF NOT EXISTS templates (
  id text PRIMARY KEY,
  workspace_id text REFERENCES workspaces(id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS results (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  kind text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS live_sessions (
  code text PRIMARY KEY,
  kind text NOT NULL,
  owner_user_id text,
  teacher_token_hash text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_activity timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);

CREATE TABLE IF NOT EXISTS live_session_students (
  id text PRIMARY KEY,
  session_code text NOT NULL REFERENCES live_sessions(code) ON DELETE CASCADE,
  display_name text NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS live_session_events (
  id bigserial PRIMARY KEY,
  session_code text NOT NULL REFERENCES live_sessions(code) ON DELETE CASCADE,
  at timestamptz NOT NULL DEFAULT now(),
  type text NOT NULL,
  body jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS teaching_runs (
  id text PRIMARY KEY,
  workspace_id text NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  lesson_id text,
  class_id text,
  status text NOT NULL CHECK (status IN ('prepared', 'live', 'paused', 'ended')),
  step_index integer NOT NULL DEFAULT 0,
  timer jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS entitlements (
  id text PRIMARY KEY,
  subject_type text NOT NULL CHECK (subject_type IN ('user', 'organization')),
  subject_id text NOT NULL,
  source text NOT NULL CHECK (source IN ('free', 'plus', 'school', 'institution', 'skoleabc_access', 'campaign', 'manual')),
  status text NOT NULL CHECK (status IN ('active', 'expired', 'revoked')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS product_grants (
  id text PRIMARY KEY,
  user_id text,
  claim_token_hash text,
  product_code text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'claimed', 'refunded', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz
);

CREATE TABLE IF NOT EXISTS audit_events (
  id bigserial PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  actor_user_id text,
  action text NOT NULL,
  target text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS workspace_snapshots (
  workspace_id text PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webhook_receipts (
  id text PRIMARY KEY,
  source text NOT NULL,
  idempotency_key text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL,
  UNIQUE (source, idempotency_key)
);

CREATE TABLE IF NOT EXISTS mail_outbox (
  id text PRIMARY KEY,
  to_email text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workspaces_owner ON workspaces(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_classes_workspace ON classes(workspace_id);
CREATE INDEX IF NOT EXISTS idx_live_sessions_owner ON live_sessions(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_entitlements_subject ON entitlements(subject_type, subject_id);
