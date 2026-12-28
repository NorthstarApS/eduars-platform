import assert from "node:assert/strict";
import test from "node:test";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  __resetRoomsForTests,
  closeRoom,
  createRoom,
  getRoom,
  joinStudent,
  postEvent,
} from "../src/lib/classroom/rooms.ts";
import {
  __resetHydrationForTests,
  hydrateRoomsFromDisk,
  persistRoomToDisk,
  removeRoomFromDisk,
} from "../src/lib/classroom/rooms-disk.server.ts";
import {
  hydrateRoomFromPostgres,
  hydrateRoomsFromPostgres,
  markRoomClosedInPostgres,
  persistRoomToPostgres,
} from "../src/server/live.server.ts";
import { getPool, query } from "../src/server/db.server.ts";

test("P0.5 (PostgreSQL): persisting one room does NOT rewrite other active rooms and appends events idempotently", async () => {
  __resetRoomsForTests();
  const roomA = createRoom("quiz", { title: "Rum A" }, "teacher_a");
  const roomB = createRoom("poll", { title: "Rum B" }, "teacher_b");

  await persistRoomToPostgres(roomA.code);
  await persistRoomToPostgres(roomB.code);

  const bBefore = await query<{ version: number; last_activity: Date }>(
    "select version, last_activity from live_sessions where code = $1",
    [roomB.code],
  );
  assert.equal(bBefore.rows[0].version, 1);

  // Mutate ONLY Room A
  const j1 = joinStudent(roomA.code, "Alma");
  assert.equal(j1.ok, true);
  if (!j1.ok) throw new Error("join failed");
  postEvent(roomA.code, "answer", { q: 1, choice: 0 }, j1.student.id);
  postEvent(roomA.code, "answer", { q: 2, choice: 1 }, j1.student.id);
  await persistRoomToPostgres(roomA.code);

  const evRows1 = await query<{ id: string }>(
    "select id from live_session_events where session_code = $1 order by id asc",
    [roomA.code],
  );
  assert.equal(evRows1.rowCount, 2);
  const firstEventId = evRows1.rows[0].id;

  // Post one more event on Room A and persist again
  postEvent(roomA.code, "answer", { q: 3, choice: 2 }, j1.student.id);
  await persistRoomToPostgres(roomA.code);

  const evRows2 = await query<{ id: string }>(
    "select id from live_session_events where session_code = $1 order by id asc",
    [roomA.code],
  );
  assert.equal(evRows2.rowCount, 3);
  assert.equal(evRows2.rows[0].id, firstEventId, "existing events must not be deleted and re-inserted");

  // Confirm Room A version incremented, Room B version stayed untouched at 1
  const aAfter = await query<{ version: number }>("select version from live_sessions where code = $1", [roomA.code]);
  const bAfter = await query<{ version: number; last_activity: Date }>(
    "select version, last_activity from live_sessions where code = $1",
    [roomB.code],
  );
  assert.equal(aAfter.rows[0].version, 3);
  assert.equal(bAfter.rows[0].version, 1, "Room B must not be rewritten when Room A changes");
  assert.equal(bAfter.rows[0].last_activity.getTime(), bBefore.rows[0].last_activity.getTime());
});

test("P0.5 (PostgreSQL): concurrent writes across rooms and reconnect after restart keep full integrity", async () => {
  __resetRoomsForTests();
  const room1 = createRoom("wall", { title: "Væg 1" }, "t1");
  const room2 = createRoom("cloud", { title: "Sky 2" }, "t2");
  await Promise.all([persistRoomToPostgres(room1.code), persistRoomToPostgres(room2.code)]);

  // Concurrent student joins and events across both rooms
  const ops: Promise<boolean>[] = [];
  for (let i = 1; i <= 5; i++) {
    const r1 = joinStudent(room1.code, `Elev1_${i}`);
    if (r1.ok) {
      postEvent(room1.code, "note", { text: `Note ${i}` }, r1.student.id);
      ops.push(persistRoomToPostgres(room1.code));
    }
    const r2 = joinStudent(room2.code, `Elev2_${i}`);
    if (r2.ok) {
      postEvent(room2.code, "word", { text: `Ord${i}` }, r2.student.id);
      ops.push(persistRoomToPostgres(room2.code));
    }
  }
  await Promise.all(ops);

  // Simulate restart: wipe in-memory cache and hydrate single room on reconnect
  __resetRoomsForTests();
  const hydrated1 = await hydrateRoomFromPostgres(room1.code);
  assert.ok(hydrated1);
  assert.equal(hydrated1.students.length, 5);
  assert.equal(hydrated1.events.filter((e) => e.type === "note").length, 5);
  assert.equal(hydrated1.events.length, 10);
  assert.equal(getRoom(room2.code), undefined, "single-room hydrate must not load unrelated rooms");

  // Reconnect existing student by ID
  const existingStudent = hydrated1.students[0];
  const reconnected = joinStudent(room1.code, existingStudent.name, existingStudent.id);
  assert.equal(reconnected.ok, true);
  if (!reconnected.ok) throw new Error("reconnect failed");
  assert.equal(reconnected.student.id, existingStudent.id);

  // Closing a room marks closed_at in Postgres so it does not resurrect on hydrate
  const closed = closeRoom(room1.code, hydrated1.teacherToken);
  assert.equal(closed.ok, true);
  await markRoomClosedInPostgres(room1.code);

  __resetRoomsForTests();
  assert.equal(await hydrateRoomFromPostgres(room1.code), null);
  await hydrateRoomsFromPostgres(true);
  assert.equal(getRoom(room1.code), undefined);
  assert.ok(getRoom(room2.code), "Room 2 must still be active");
});

test("P0.5 (Disk): per-room atomic disk files persist and remove cleanly", () => {
  const prevFile = process.env.EDUARS_ROOMS_FILE;
  const tmpBase = join(tmpdir(), `eduars-p05-disk-${Date.now()}`, "live-rooms.json");
  process.env.EDUARS_ROOMS_FILE = tmpBase;
  try {
    __resetRoomsForTests();
    __resetHydrationForTests();
    const rA = createRoom("quiz", { title: "Disk A" }, "ta");
    const rB = createRoom("poll", { title: "Disk B" }, "tb");
    persistRoomToDisk(rA.code);
    persistRoomToDisk(rB.code);
    removeRoomFromDisk(rB.code);

    __resetRoomsForTests();
    __resetHydrationForTests();
    hydrateRoomsFromDisk();
    assert.ok(getRoom(rA.code));
    assert.equal(getRoom(rB.code), undefined);
  } finally {
    rmSync(join(tmpBase, ".."), { recursive: true, force: true });
    process.env.EDUARS_ROOMS_FILE = prevFile;
  }
});

test.after(async () => {
  await getPool().end();
});
