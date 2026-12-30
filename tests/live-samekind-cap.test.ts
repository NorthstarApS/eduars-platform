import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { entitlementsFor } from "../src/server/entitlements.server.ts";
import { openHttpRoom } from "../src/server/live-http.server.ts";
import { countOpenLiveSessions, LiveSessionLimitError, markRoomClosedInPostgres } from "../src/server/live.server.ts";
import { __resetRoomsForTests, closeRoom, createRoom, getRoom } from "../src/lib/classroom/rooms.ts";

const roomApi = readFileSync("src/lib/classroom/room-api.ts", "utf8");
const liveHttp = readFileSync("src/server/live-http.server.ts", "utf8");
const lobby = readFileSync("src/components/classroom/RoomLobby.tsx", "utf8");
const roomsSrc = readFileSync("src/lib/classroom/rooms.ts", "utf8");
const run = Date.now();
const openedCodes: string[] = [];

test.after(async () => {
  for (const code of openedCodes) {
    await markRoomClosedInPostgres(code).catch(() => undefined);
    await query("delete from live_sessions where code = $1", [code]).catch(() => undefined);
  }
  await query('delete from "user" where id like $1', [`skc_%_${run}`]);
  await getPool().end();
});

async function teacher(tag: string) {
  const id = `skc_${tag}_${run}`;
  await query('insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$1,$2,true,now(),now())', [
    id,
    `${id}@example.test`,
  ]);
  await ensurePersonalWorkspace(id, tag);
  return { id };
}

function openLiveRoomHandler() {
  const start = roomApi.indexOf("export const openLiveRoom");
  const end = roomApi.indexOf("export const joinLiveRoom");
  assert.ok(start >= 0 && end > start);
  return roomApi.slice(start, end);
}

test("live-samekind-cap: lobby openLiveRoom uses the cap-first HTTP open and does not close same-kind rooms", () => {
  const handler = openLiveRoomHandler();
  assert.match(handler, /openHttpRoom/);
  assert.doesNotMatch(handler, /closeOwnerRoomCodes/);
  assert.doesNotMatch(handler, /closeOwnerRooms/);
  assert.match(liveHttp, /assertCanOpenLiveSession\(ownerUserId\)/);
  assert.match(liveHttp, /createRoom\(kind, payload, ownerUserId\)/);
  const capAt = liveHttp.indexOf("assertCanOpenLiveSession");
  const createAt = liveHttp.indexOf("createRoom(kind, payload, ownerUserId)");
  assert.ok(capAt >= 0 && createAt > capAt, "HTTP/lobby open must assert the cap before creating a room");
  assert.match(lobby, /resumeLiveRoom/);
  assert.match(lobby, /session-limit/);
  assert.match(lobby, /t\.live\.sessionLimit/);
});

test("live-samekind-cap: closing one room leaves the owner's other same-kind rooms open", () => {
  __resetRoomsForTests();
  const first = createRoom("lesson", { title: "SKC-1" }, "owner-skc");
  const second = createRoom("lesson", { title: "SKC-2" }, "owner-skc");
  const otherKind = createRoom("quiz", { title: "SKC-Q" }, "owner-skc");
  const closed = closeRoom(first.code, first.teacherToken);
  assert.equal(closed.ok, true);
  assert.equal(getRoom(first.code), undefined);
  assert.equal(getRoom(second.code)?.code, second.code);
  assert.equal(getRoom(otherKind.code)?.code, otherKind.code);
  assert.doesNotMatch(roomsSrc, /if \(room\.ownerUserId\) closeOwnerRooms\(room\.kind, room\.ownerUserId\)/);
});

test("live-samekind-cap postgres: API open rejects a fifth same-kind room and keeps the first four", async () => {
  __resetRoomsForTests();
  const a = await teacher("api");
  assert.equal((await entitlementsFor(a.id)).capabilities["live.sessions"], 4);

  const first: string[] = [];
  for (let i = 0; i < 4; i++) {
    const opened = await openHttpRoom("lesson", { title: `SKC-API-${i + 1}` }, a.id);
    openedCodes.push(opened.code);
    first.push(opened.code);
  }
  assert.equal(await countOpenLiveSessions(a.id), 4);

  await assert.rejects(() => openHttpRoom("lesson", { title: "SKC-API-FIFTH" }, a.id), LiveSessionLimitError);

  const kept = await query<{ code: string; kind: string; closed_at: Date | null }>(
    "select code, kind, closed_at from live_sessions where owner_user_id = $1 order by created_at, code",
    [a.id],
  );
  assert.equal(kept.rows.length, 4);
  assert.deepEqual(
    kept.rows.map((row) => row.code).sort(),
    [...first].sort(),
  );
  assert.equal(
    kept.rows.every((row) => row.closed_at == null && row.kind === "lesson"),
    true,
  );
  assert.equal(await countOpenLiveSessions(a.id), 4);
});

test("live-samekind-cap postgres: lobby/same-kind open path rejects a fifth room without closing earlier rooms", async () => {
  __resetRoomsForTests();
  const a = await teacher("lobby");
  const first: string[] = [];
  for (let i = 0; i < 4; i++) {
    const opened = await openHttpRoom("wall", { title: `SKC-LOBBY-${i + 1}` }, a.id);
    openedCodes.push(opened.code);
    first.push(opened.code);
  }

  // RoomLobby openLiveRoom now delegates to openHttpRoom, the same cap-first path.
  await assert.rejects(() => openHttpRoom("wall", { title: "SKC-LOBBY-FIFTH" }, a.id), LiveSessionLimitError);

  const kept = await query<{ code: string; closed_at: Date | null }>(
    "select code, closed_at from live_sessions where owner_user_id = $1 and kind = $2 order by created_at, code",
    [a.id, "wall"],
  );
  assert.equal(kept.rows.length, 4);
  assert.deepEqual(
    kept.rows.map((row) => row.code).sort(),
    [...first].sort(),
  );
  assert.equal(
    kept.rows.every((row) => row.closed_at == null),
    true,
  );

  const underCap = await teacher("undercap");
  const one = await openHttpRoom("quiz", { title: "SKC-ONE" }, underCap.id);
  const two = await openHttpRoom("quiz", { title: "SKC-TWO" }, underCap.id);
  openedCodes.push(one.code, two.code);
  assert.equal(await countOpenLiveSessions(underCap.id), 2);
  const stillOpen = await query<{ n: string }>(
    "select count(*)::text as n from live_sessions where owner_user_id = $1 and closed_at is null",
    [underCap.id],
  );
  assert.equal(stillOpen.rows[0]?.n, "2");
});
