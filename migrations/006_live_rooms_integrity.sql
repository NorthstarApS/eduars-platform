-- P0.5: Additive live-room integrity columns and indexes for per-room persistence
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;
ALTER TABLE live_session_events ADD COLUMN IF NOT EXISTS event_uid text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_live_session_events_uid
  ON live_session_events (session_code, event_uid)
  WHERE event_uid IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_live_session_students_code
  ON live_session_students (session_code);

CREATE INDEX IF NOT EXISTS idx_live_session_events_code_id
  ON live_session_events (session_code, id);
