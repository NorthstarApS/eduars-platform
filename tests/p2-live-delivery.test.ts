import assert from "node:assert/strict";
import test from "node:test";
import {
  __resetRoomsForTests,
  createRoom,
  getRoom,
  mergeRooms,
  setPayload,
  type Room,
} from "../src/lib/classroom/rooms.ts";
import { hydrateRoomsFromPostgres, persistRoomToPostgres } from "../src/server/live.server.ts";
import { getPool } from "../src/server/db.server.ts";
import { __resetRateLimitForTests, checkRateLimit } from "../src/server/rate-limit.server.ts";

function snapshot(room: Room, lastActivity: number, payload: Room["payload"]): Room {
  return {
    ...room,
    lastActivity,
    payload,
    teacherToken: "",
    students: [...room.students],
    events: [...room.events],
  };
}

test("P2 live: a stale snapshot does not overwrite a newer in-memory payload", () => {
  __resetRoomsForTests();
  const room = createRoom("quiz", { seq: 1 }, "teacher");
  const stale = snapshot(room, room.lastActivity, { seq: 1 });
  const patched = setPayload(room.code, { seq: 2 }, room.teacherToken);
  assert.equal(patched.ok, true);
  mergeRooms([stale]);
  assert.deepEqual(getRoom(room.code)?.payload, { seq: 2 });
});

test("P2 live: a newer snapshot still updates an older in-memory room", () => {
  __resetRoomsForTests();
  const room = createRoom("quiz", { seq: 1 }, "teacher");
  mergeRooms([snapshot(room, room.lastActivity + 50, { seq: 9 })]);
  assert.deepEqual(getRoom(room.code)?.payload, { seq: 9 });
});

test("P2 live: reloading every room from Postgres keeps an unpersisted teacher change", async () => {
  __resetRoomsForTests();
  const room = createRoom("poll", { marker: "live", seq: 1 }, "teacher");
  await persistRoomToPostgres(room.code);
  const patched = setPayload(room.code, { marker: "live", seq: 2 }, room.teacherToken);
  assert.equal(patched.ok, true);
  await hydrateRoomsFromPostgres(true);
  assert.equal(getRoom(room.code)?.payload.seq, 2);
});

test("P2 live: join and open limits allow a school behind one IP", () => {
  __resetRateLimitForTests();
  const ip = "direct";
  for (let i = 0; i < 120; i++) {
    assert.equal(checkRateLimit("live.open", ip, { max: 120, windowMs: 60_000 }).allowed, true);
  }
  assert.equal(checkRateLimit("live.open", ip, { max: 120, windowMs: 60_000 }).allowed, false);

  for (let classroom = 0; classroom < 25; classroom++) {
    const code = `ROOM${classroom}`;
    for (let student = 0; student < 35; student++) {
      assert.equal(checkRateLimit("live.join.room", `${ip}:${code}`, { max: 120, windowMs: 60_000 }).allowed, true);
      assert.equal(checkRateLimit("live.join", ip, { max: 2500, windowMs: 60_000 }).allowed, true);
    }
  }
  assert.equal(checkRateLimit("live.join.missing", ip, { max: 20, windowMs: 60_000 }).allowed, true);
});

test.after(async () => {
  await getPool().end();
});
