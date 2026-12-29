import { createHash } from "node:crypto";
import { query, withTx } from "./db.server";
import { entitlementsFor } from "./entitlements.server";
import type { Room, RoomEvent } from "../lib/classroom/rooms";
import { allTeacherTokenHashes, exportRooms, getRoom, hashTeacherToken, mergeRooms } from "../lib/classroom/rooms";

export class LiveSessionLimitError extends Error {
  constructor() {
    super("session-limit");
    this.name = "LiveSessionLimitError";
  }
}

const LIVE_IDLE_SQL = "30 minutes";
const LIVE_MAX_AGE_SQL = "180 minutes";

export async function countOpenLiveSessions(ownerUserId: string): Promise<number> {
  const res = await query<{ n: string }>(
    `select count(*)::text as n
       from live_sessions
      where owner_user_id = $1
        and closed_at is null
        and last_activity > now() - interval '${LIVE_IDLE_SQL}'
        and created_at > now() - interval '${LIVE_MAX_AGE_SQL}'`,
    [ownerUserId],
  );
  return Number(res.rows[0]?.n ?? 0);
}

export async function liveSessionCapFor(ownerUserId: string): Promise<number> {
  const snap = await entitlementsFor(ownerUserId);
  const cap = Number(snap.capabilities["live.sessions"]);
  return Number.isFinite(cap) && cap > 0 ? cap : 4;
}

export async function withOwnerLiveSessionLock<T>(ownerUserId: string | null, fn: () => Promise<T>): Promise<T> {
  if (!ownerUserId) return fn();
  return withTx(async (q) => {
    await q("select pg_advisory_xact_lock(hashtext($1))", [`eduars-live-sessions:${ownerUserId}`]);
    return fn();
  });
}

export async function assertCanOpenLiveSession(ownerUserId: string | null): Promise<void> {
  if (!ownerUserId) return;
  const [open, cap] = await Promise.all([countOpenLiveSessions(ownerUserId), liveSessionCapFor(ownerUserId)]);
  if (open >= cap) throw new LiveSessionLimitError();
}

function eventUid(roomCode: string, event: RoomEvent, idx: number): string {
  if (event.uid) return event.uid;
  return createHash("sha256")
    .update(`${roomCode}:${event.at}:${event.type}:${idx}:${JSON.stringify(event.body)}`)
    .digest("hex")
    .slice(0, 32);
}

let hydratedAt = 0;
const roomLocks = new Map<string, Promise<void>>();

function withRoomLock<T>(code: string, fn: () => Promise<T>): Promise<T> {
  const key = code.toUpperCase();
  const prev = roomLocks.get(key) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  roomLocks.set(key, tail);
  void tail.finally(() => {
    if (roomLocks.get(key) === tail) roomLocks.delete(key);
  });
  return run;
}

export async function persistRoomToPostgres(code: string): Promise<boolean> {
  const normalized = code.toUpperCase();
  return withRoomLock(normalized, async () => {
    // Read the room after the lock is held, so a queued persist writes the latest memory state.
    const room = getRoom(normalized);
    if (!room) return false;

    const tokenHash = room.teacherTokenHash || (room.teacherToken ? hashTeacherToken(room.teacherToken) : "");
    const tokenHashes = allTeacherTokenHashes(room);
    const cleanPayload: Record<string, unknown> = { ...room.payload };
    delete cleanPayload.teacherToken;
    if (tokenHashes.length > 1) {
      cleanPayload._teacherTokenHashes = tokenHashes;
    } else {
      delete cleanPayload._teacherTokenHashes;
    }

    await withTx(async (q) => {
      await q(
        `insert into live_sessions (code, kind, owner_user_id, teacher_token_hash, payload, created_at, last_activity, version, closed_at)
         values ($1,$2,$3,$4,$5,to_timestamp($6/1000.0), to_timestamp($7/1000.0), 1, null)
         on conflict (code) do update set
           teacher_token_hash = $4,
           payload = $5,
           last_activity = to_timestamp($7/1000.0),
           kind = $2,
           owner_user_id = coalesce($3, live_sessions.owner_user_id),
           version = live_sessions.version + 1,
           closed_at = null`,
        [
          room.code,
          room.kind,
          room.ownerUserId,
          tokenHash,
          cleanPayload,
          room.createdAt,
          room.lastActivity,
        ],
      );

      const studentIds = room.students.map((s) => s.id);
      if (studentIds.length > 0) {
        await q(
          "delete from live_session_students where session_code = $1 and not (id = any($2::text[]))",
          [room.code, studentIds],
        );
        for (const student of room.students) {
          await q(
            `insert into live_session_students (id, session_code, display_name, joined_at)
             values ($1,$2,$3,to_timestamp($4/1000.0))
             on conflict (id) do update set display_name = excluded.display_name`,
            [student.id, room.code, student.name, student.joinedAt],
          );
        }
      } else {
        await q("delete from live_session_students where session_code = $1", [room.code]);
      }

      for (const [idx, event] of room.events.entries()) {
        const euid = eventUid(room.code, event, idx);
        event.uid = euid;
        await q(
          `insert into live_session_events (session_code, at, type, body, event_uid)
           values ($1, to_timestamp($2/1000.0), $3, $4, $5)
           on conflict (session_code, event_uid) where event_uid is not null do nothing`,
          [room.code, event.at, event.type, event.body, euid],
        );
      }
    });
    return true;
  });
}

export async function markRoomClosedInPostgres(code: string): Promise<void> {
  const normalized = code.toUpperCase();
  await withRoomLock(normalized, async () => {
    await query(
      "update live_sessions set closed_at = now(), version = version + 1 where code = $1 and closed_at is null",
      [normalized],
    );
  });
}

export async function persistRoomsToPostgres() {
  const rooms = exportRooms();
  await Promise.all(rooms.map((room) => persistRoomToPostgres(room.code)));
}

async function loadRoomRow(row: {
  code: string;
  kind: Room["kind"];
  owner_user_id: string | null;
  teacher_token_hash: string;
  payload: Record<string, unknown>;
  created_at: Date;
  last_activity: Date;
}): Promise<Room> {
  const [students, events] = await Promise.all([
    query<{ id: string; display_name: string; joined_at: Date }>(
      "select id, display_name, joined_at from live_session_students where session_code = $1 order by joined_at asc",
      [row.code],
    ),
    query<{ at: Date; type: string; body: Record<string, unknown>; event_uid: string | null }>(
      "select at, type, body, event_uid from live_session_events where session_code = $1 order by id asc",
      [row.code],
    ),
  ]);
  const payload = { ...(row.payload ?? {}) };
  delete payload.teacherToken;
  const rawHashes = Array.isArray(payload._teacherTokenHashes)
    ? payload._teacherTokenHashes.filter((h): h is string => typeof h === "string" && h.length === 64)
    : [];
  delete payload._teacherTokenHashes;
  const tokenHashes = [...new Set([...rawHashes, ...(row.teacher_token_hash ? [row.teacher_token_hash] : [])])].slice(-5);
  return {
    code: row.code,
    kind: row.kind,
    createdAt: row.created_at.getTime(),
    lastActivity: row.last_activity.getTime(),
    teacherToken: "",
    teacherTokenHash: row.teacher_token_hash,
    teacherTokenHashes: tokenHashes,
    ownerUserId: row.owner_user_id,
    payload: payload as Room["payload"],
    students: students.rows.map((s) => ({ id: s.id, name: s.display_name, joinedAt: s.joined_at.getTime() })),
    events: events.rows.map((event) => ({
      at: event.at.getTime(),
      type: event.type,
      body: event.body as Room["events"][number]["body"],
      ...(event.event_uid ? { uid: event.event_uid } : {}),
    })),
  };
}

export async function hydrateRoomFromPostgres(code: string): Promise<Room | null> {
  const normalized = code.toUpperCase();
  const res = await query<{
    code: string;
    kind: Room["kind"];
    owner_user_id: string | null;
    teacher_token_hash: string;
    payload: Record<string, unknown>;
    created_at: Date;
    last_activity: Date;
  }>(
    "select code, kind, owner_user_id, teacher_token_hash, payload, created_at, last_activity from live_sessions where code = $1 and closed_at is null",
    [normalized],
  );
  const row = res.rows[0];
  if (!row) return null;
  const room = await loadRoomRow(row);
  mergeRooms([room]);
  return room;
}

export async function hydrateRoomsFromPostgres(force = false) {
  if (!force && Date.now() - hydratedAt < 750) return;
  hydratedAt = Date.now();
  const sessions = await query<{
    code: string;
    kind: Room["kind"];
    owner_user_id: string | null;
    teacher_token_hash: string;
    payload: Record<string, unknown>;
    created_at: Date;
    last_activity: Date;
  }>("select code, kind, owner_user_id, teacher_token_hash, payload, created_at, last_activity from live_sessions where closed_at is null");
  const rooms = await Promise.all(sessions.rows.map((row) => loadRoomRow(row)));
  if (rooms.length) mergeRooms(rooms);
}
