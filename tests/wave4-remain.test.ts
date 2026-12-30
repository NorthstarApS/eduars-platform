import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { messages } from "../src/lib/classroom/i18n.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { entitlementsFor } from "../src/server/entitlements.server.ts";
import { openHttpRoom } from "../src/server/live-http.server.ts";
import { countOpenLiveSessions, LiveSessionLimitError, markRoomClosedInPostgres } from "../src/server/live.server.ts";
import { uid } from "../src/lib/classroom/id.ts";
import { __resetRoomsForTests } from "../src/lib/classroom/rooms.ts";

const css = readFileSync("src/styles/classroom.css", "utf8");
const board = readFileSync("src/components/tools/BoardTool.tsx", "utf8");
const lesson = readFileSync("src/components/tools/LessonFlowTool.tsx", "utf8");
const remoteUi = readFileSync("src/components/classroom/TeacherRemote.tsx", "utf8");
const lobby = readFileSync("src/components/classroom/RoomLobby.tsx", "utf8");
const run = Date.now();
const openedCodes: string[] = [];

test.after(async () => {
  for (const code of openedCodes) {
    await markRoomClosedInPostgres(code).catch(() => undefined);
    await query("delete from live_sessions where code = $1", [code]).catch(() => undefined);
  }
  await query('delete from "user" where id like $1', [`w4r_%_${run}`]);
  await getPool().end();
});

async function teacher(tag: string) {
  const id = `w4r_${tag}_${run}`;
  await query('insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$1,$2,true,now(),now())', [
    id,
    `${id}@example.test`,
  ]);
  await ensurePersonalWorkspace(id, tag);
  return { id };
}

test("wave4-remain: lesson Numio overlay leaves Afslut lektion and Luk værktøj reachable", () => {
  assert.match(css, /\.edu-lesson-live \.edu-board-overlay:has\(> \.edu-numio-overlay\) \{[^}]*position:\s*absolute/s);
  assert.match(css, /\.edu-lesson-live \.edu-lesson-bar \{[^}]*z-index:\s*40/s);
  assert.match(lesson, /data-lesson-chrome="1"/);
  assert.match(lesson, /t\.live\.endLesson/);
  assert.match(board, /t\.board\.closeOverlay/);
  assert.match(board, /(?:setOverlay|requestOverlay)\(null\)/);
});

test("wave4-remain: de/sv/nb Teacher Remote strings are localized", () => {
  assert.equal(messages("da").remote.title, "Fjernbetjening");
  assert.equal(messages("en").remote.title, "Teacher remote");
  assert.equal(messages("de").remote.title, "Fernbedienung");
  assert.equal(messages("sv").remote.title, "Fjärrkontroll");
  assert.equal(messages("nb").remote.title, "Fjernkontroll");
  for (const lang of ["de", "sv", "nb"] as const) {
    assert.notEqual(messages(lang).remote.title, "Fjernbetjening");
    assert.notEqual(messages(lang).remote.openRemote, "Fjernbetjening");
    assert.notEqual(messages(lang).remote.lead, messages("da").remote.lead);
  }
});

test("wave4-remain: Teacher Remote stays same-account; PIN pairing is not in current product docs", () => {
  assert.match(remoteUi, /copy\.needLogin/);
  assert.match(remoteUi, /\/api\/remote\/command/);
  assert.doesNotMatch(remoteUi, /pairing|pinkode|pairCode|remotePin/i);
});

test("wave4-remain: live session cap surfaces a controlled error", () => {
  assert.match(lobby, /session-limit/);
  assert.match(lobby, /t\.live\.sessionLimit/);
  assert.equal(messages("da").live.sessionLimit.includes("bevaret"), true);
});

test("wave4-remain postgres: free live.sessions cap rejects the fifth open without closing earlier rooms", async () => {
  __resetRoomsForTests();
  const a = await teacher("a");
  const b = await teacher("b");
  assert.equal((await entitlementsFor(a.id)).capabilities["live.sessions"], 4);

  const first: string[] = [];
  for (let i = 0; i < 4; i++) {
    const opened = await openHttpRoom("lesson", { title: `W4R-${i + 1}` }, a.id);
    openedCodes.push(opened.code);
    first.push(opened.code);
  }
  assert.equal(await countOpenLiveSessions(a.id), 4);

  await assert.rejects(() => openHttpRoom("quiz", { title: "W4R-OVER" }, a.id), LiveSessionLimitError);

  const kept = await query<{ code: string; closed_at: Date | null }>(
    "select code, closed_at from live_sessions where owner_user_id = $1 order by created_at, code",
    [a.id],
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
  assert.equal(await countOpenLiveSessions(a.id), 4);

  const other = await openHttpRoom("lesson", { title: "W4R-B" }, b.id);
  openedCodes.push(other.code);
  assert.equal(await countOpenLiveSessions(b.id), 1);
  assert.equal(await countOpenLiveSessions(a.id), 4);
});
