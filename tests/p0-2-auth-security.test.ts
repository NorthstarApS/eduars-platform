import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { isTestFlagAllowed, validateAuthSecret } from "../src/server/env.server.ts";
import { __resetRateLimitForTests, checkRateLimit, rateLimitResponse } from "../src/server/rate-limit.server.ts";
import {
  __resetRoomsForTests,
  closeRoom,
  createRoom,
  getRoom,
  hashTeacherToken,
  setPayload,
  verifyTeacherToken,
} from "../src/lib/classroom/rooms.ts";
import { __resetHydrationForTests, hydrateRoomsFromDisk, persistRoomsToDisk } from "../src/lib/classroom/rooms-disk.server.ts";
import { hydrateRoomsFromPostgres, persistRoomsToPostgres } from "../src/server/live.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";
import { emptyState, type ClassRecord, type ClassroomState } from "../src/lib/classroom/storage.ts";

test("P0.2: validateAuthSecret rejects missing, short and placeholder secrets", () => {
  assert.throws(() => validateAuthSecret(""), /missing-env:BETTER_AUTH_SECRET/);
  assert.throws(() => validateAuthSecret("short-secret"), /min-length-32/);
  assert.throws(() => validateAuthSecret("SKIFT_TIL_MINDST_32_TEGN_HEMMELIG_NOEGLE"), /placeholder/);
  assert.throws(() => validateAuthSecret("dev-secret-123456789012345678901234567890"), /placeholder/);
  const ok = validateAuthSecret("a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718");
  assert.equal(ok.length, 48);
});

test("P0.2: test flags EDUARS_MAIL_PREVIEW and EDUARS_ALLOW_TEST_GRANTS are blocked in production", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevMail = process.env.EDUARS_MAIL_PREVIEW;
  const prevGrants = process.env.EDUARS_ALLOW_TEST_GRANTS;
  try {
    process.env.EDUARS_MAIL_PREVIEW = "1";
    process.env.EDUARS_ALLOW_TEST_GRANTS = "1";
    process.env.NODE_ENV = "development";
    assert.equal(isTestFlagAllowed("EDUARS_MAIL_PREVIEW"), true);
    assert.equal(isTestFlagAllowed("EDUARS_ALLOW_TEST_GRANTS"), true);

    process.env.NODE_ENV = "production";
    assert.equal(isTestFlagAllowed("EDUARS_MAIL_PREVIEW"), false);
    assert.equal(isTestFlagAllowed("EDUARS_ALLOW_TEST_GRANTS"), false);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    process.env.EDUARS_MAIL_PREVIEW = prevMail;
    process.env.EDUARS_ALLOW_TEST_GRANTS = prevGrants;
  }
});

test("P0.2: rate limiter enforces 429 with Retry-After on /api/live/join and auth buckets", () => {
  __resetRateLimitForTests();
  const base = 1_700_000_000_000;
  for (let i = 0; i < 15; i++) {
    const r = checkRateLimit("live.join.missing", "10.0.0.99", { max: 15, windowMs: 60_000 }, base + i * 100);
    assert.equal(r.allowed, true);
  }
  const blocked = checkRateLimit("live.join.missing", "10.0.0.99", { max: 15, windowMs: 60_000 }, base + 2000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  const resp = rateLimitResponse(blocked);
  assert.equal(resp.status, 429);
  assert.ok(resp.headers.get("Retry-After"));
});

test("P0.2 (PostgreSQL + disk): live-room teacherToken is hashed server-side and never stored in plaintext", async () => {
  const prevFile = process.env.EDUARS_ROOMS_FILE;
  const tmpFile = join(tmpdir(), `eduars-p02-rooms-${Date.now()}.json`);
  process.env.EDUARS_ROOMS_FILE = tmpFile;
  try {
    __resetRoomsForTests();
    __resetHydrationForTests();
    const room = createRoom("quiz", { title: "Sikkerhedstest" }, "teacher_a");
    const plainToken = room.teacherToken;
    assert.ok(plainToken.length >= 24);
    assert.equal(room.teacherTokenHash, hashTeacherToken(plainToken));

    persistRoomsToDisk();
    const diskText = readFileSync(tmpFile, "utf8");
    assert.equal(diskText.includes(plainToken), false, "disk store must never contain plaintext teacherToken");
    assert.equal(diskText.includes(room.teacherTokenHash), true, "disk store must keep teacherTokenHash");

    await persistRoomsToPostgres();
    const dbRow = await query<{ teacher_token_hash: string; payload: Record<string, unknown> }>(
      "select teacher_token_hash, payload from live_sessions where code = $1",
      [room.code],
    );
    assert.equal(dbRow.rowCount, 1);
    assert.equal(dbRow.rows[0].teacher_token_hash, hashTeacherToken(plainToken));
    assert.equal("teacherToken" in dbRow.rows[0].payload, false, "live_sessions.payload must not store plaintext teacherToken");
    assert.equal(JSON.stringify(dbRow.rows[0].payload).includes(plainToken), false);

    // Hydrate from scratch from Postgres and verify token auth still works via hash
    __resetRoomsForTests();
    await hydrateRoomsFromPostgres(true);
    const hydrated = getRoom(room.code);
    assert.ok(hydrated);
    assert.equal(hydrated.teacherToken, "");
    assert.equal(verifyTeacherToken(hydrated, plainToken), true);
    assert.equal(verifyTeacherToken(hydrated, "wrong-token"), false);

    const denied = setPayload(room.code, { hacked: true }, "wrong-token");
    assert.equal(denied.ok, false);
    const allowed = setPayload(room.code, { title: "Opdateret" }, plainToken);
    assert.equal(allowed.ok, true);

    const deniedClose = closeRoom(room.code, "wrong-token");
    assert.equal(deniedClose.ok, false);
    const okClose = closeRoom(room.code, plainToken);
    assert.equal(okClose.ok, true);

    // Also verify disk hydration rejects wrong token and accepts original token
    __resetRoomsForTests();
    __resetHydrationForTests();
    hydrateRoomsFromDisk();
    const fromDisk = getRoom(room.code);
    assert.ok(fromDisk);
    assert.equal(verifyTeacherToken(fromDisk, plainToken), true);
    assert.equal(verifyTeacherToken(fromDisk, "wrong-token"), false);
  } finally {
    rmSync(tmpFile, { force: true });
    process.env.EDUARS_ROOMS_FILE = prevFile;
  }
});

test("P0.2 (PostgreSQL): strict tenant isolation between two teachers", async () => {
  const ts = Date.now();
  const teacherA = "usr_p02_a_" + ts;
  const teacherB = "usr_p02_b_" + ts;
  await query(
    'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$2,$3,true,now(),now()), ($4,$5,$6,true,now(),now())',
    [teacherA, "Teacher A", teacherA + "@example.test", teacherB, "Teacher B", teacherB + "@example.test"],
  );
  const wsA = await ensurePersonalWorkspace(teacherA);
  const wsB = await ensurePersonalWorkspace(teacherB);

  const classA: ClassRecord = {
    id: "cls_iso_a_" + ts,
    name: "8.A Privat",
    students: [{ id: "st_iso_a_" + ts, name: "Elev A", present: true }],
  };
  const stateA: ClassroomState = { ...emptyState("da"), classes: [classA] };
  const savedA = await saveWorkspace(teacherA, wsA, 0, stateA);
  assert.equal(savedA.ok, true);

  // Teacher B cannot load or save Teacher A's workspace
  await assert.rejects(() => loadWorkspace(teacherB, wsA), /forbidden/);
  await assert.rejects(() => saveWorkspace(teacherB, wsA, 1, emptyState("da")), /forbidden/);

  // Teacher B cannot hijack Teacher A's class ID inside Teacher B's workspace
  await assert.rejects(() => saveWorkspace(teacherB, wsB, 0, stateA), /foreign-reference/);

  // Teacher A's data remains untouched
  const reloadedA = await loadWorkspace(teacherA, wsA);
  assert.equal(reloadedA.state.classes[0]?.name, "8.A Privat");

  await getPool().end();
});
