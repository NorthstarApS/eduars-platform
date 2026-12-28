import { query } from "./db.server";
import type { Room } from "../lib/classroom/rooms";
import { exportRooms, hashTeacherToken, mergeRooms } from "../lib/classroom/rooms";

let hydratedAt = 0;
let persistChain = Promise.resolve();

export async function persistRoomsToPostgres() {
  const run = persistChain.then(() => persistRoomsToPostgresNow());
  persistChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function persistRoomsToPostgresNow() {
  const rooms = exportRooms();
  for (const room of rooms) {
    const tokenHash = room.teacherTokenHash || (room.teacherToken ? hashTeacherToken(room.teacherToken) : "");
    // Never persist plaintext teacherToken in payload JSONB
    const cleanPayload = { ...room.payload };
    delete (cleanPayload as Record<string, unknown>).teacherToken;
    await query(
      `insert into live_sessions (code, kind, owner_user_id, teacher_token_hash, payload, created_at, last_activity)
       values ($1,$2,$3,$4,$5,to_timestamp($6/1000.0), to_timestamp($7/1000.0))
       on conflict (code) do update set
         teacher_token_hash = $4,
         payload = $5,
         last_activity = to_timestamp($7/1000.0),
         kind = $2,
         owner_user_id = coalesce($3, live_sessions.owner_user_id)`,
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
    await query("delete from live_session_students where session_code = $1", [room.code]);
    for (const student of room.students) {
      await query(
        "insert into live_session_students (id, session_code, display_name, joined_at) values ($1,$2,$3,to_timestamp($4/1000.0))",
        [student.id, room.code, student.name, student.joinedAt],
      );
    }
    await query("delete from live_session_events where session_code = $1", [room.code]);
    for (const event of room.events) {
      await query("insert into live_session_events (session_code, at, type, body) values ($1, to_timestamp($2/1000.0), $3, $4)", [
        room.code,
        event.at,
        event.type,
        event.body,
      ]);
    }
  }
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
  const rooms: Room[] = [];
  for (const row of sessions.rows) {
    const students = await query<{ id: string; display_name: string; joined_at: Date }>(
      "select id, display_name, joined_at from live_session_students where session_code = $1",
      [row.code],
    );
    const events = await query<{ at: Date; type: string; body: Record<string, unknown> }>(
      "select at, type, body from live_session_events where session_code = $1 order by id",
      [row.code],
    );
    const payload = { ...(row.payload ?? {}) };
    delete payload.teacherToken;
    rooms.push({
      code: row.code,
      kind: row.kind,
      createdAt: row.created_at.getTime(),
      lastActivity: row.last_activity.getTime(),
      teacherToken: "",
      teacherTokenHash: row.teacher_token_hash,
      ownerUserId: row.owner_user_id,
      payload: payload as Room["payload"],
      students: students.rows.map((s) => ({ id: s.id, name: s.display_name, joinedAt: s.joined_at.getTime() })),
      events: events.rows.map((event) => ({ at: event.at.getTime(), type: event.type, body: event.body as Room["events"][number]["body"] })),
    });
  }
  if (rooms.length) mergeRooms(rooms);
}
