DROP INDEX IF EXISTS idx_live_session_events_code_id;
DROP INDEX IF EXISTS idx_live_session_students_code;
DROP INDEX IF EXISTS idx_live_session_events_uid;
ALTER TABLE live_session_events DROP COLUMN IF EXISTS event_uid;
ALTER TABLE live_sessions DROP COLUMN IF EXISTS version;
