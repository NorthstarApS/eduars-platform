import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { emptyState, normalizeClassroomState, type ClassroomState } from "../src/lib/classroom/storage.ts";
import { applyRemoteCommand, parseRemoteCommand, remoteView, InvalidRemoteCommandError } from "../src/lib/classroom/teacher-remote.ts";
import { parseTafelJson, readNumioRecord, writeNumioRecord } from "../src/lib/classroom/numio-host.ts";
import { validateWorkspacePayload } from "../src/lib/classroom/workspace-payload.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { entitlementsFor } from "../src/server/entitlements.server.ts";
import { applyRemoteCommandFor, remoteStateFor } from "../src/server/teacher-remote.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";
import { uid } from "../src/lib/classroom/id.ts";

const remoteUi = readFileSync("src/components/classroom/TeacherRemote.tsx", "utf8");
const board = readFileSync("src/components/tools/BoardTool.tsx", "utf8");
const auth = readFileSync("src/server/auth.server.ts", "utf8");
const konto = readFileSync("src/routes/$locale/konto/index.tsx", "utf8");
const classroomState = readFileSync("src/components/classroom/state.tsx", "utf8");
const presentSync = readFileSync("src/lib/classroom/present-sync.ts", "utf8");
const nameWheel = readFileSync("src/components/tools/NameWheelTool.tsx", "utf8");
const run = Date.now();

function classState(name: string): ClassroomState {
  const state = emptyState("da");
  const classId = uid("cls");
  return {
    ...state,
    classes: [{ id: classId, name, students: [{ id: uid("st"), name: "Elev 01" }, { id: uid("st"), name: "Elev 02" }] }],
    activeClassId: classId,
  };
}

test.after(async () => {
  await query('delete from "user" where id like $1', [`w4_%_${run}`]);
  await getPool().end();
});

async function teacher(tag: string) {
  const id = `w4_${tag}_${run}`;
  await query('insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$1,$2,true,now(),now())', [
    id,
    `${id}@example.test`,
  ]);
  const workspaceId = await ensurePersonalWorkspace(id, tag);
  return { id, workspaceId };
}

test("wave4: incomplete remote commands fail controlled", () => {
  assert.throws(() => parseRemoteCommand(null), InvalidRemoteCommandError);
  assert.throws(() => parseRemoteCommand({}), InvalidRemoteCommandError);
  assert.throws(() => parseRemoteCommand({ type: "board.explode" }), InvalidRemoteCommandError);
  assert.throws(() => parseRemoteCommand({ type: "traffic.set" }), InvalidRemoteCommandError);
  assert.equal(parseRemoteCommand({ type: "timer.start" }).type, "timer.start");
});

test("wave4: remote commands change board timer, traffic, page and wheel without dropping class data", () => {
  let state = classState("W4-KLASSE");
  state = applyRemoteCommand(state, { type: "timer.start" });
  assert.equal(remoteView(state).timerRunning, true);
  state = applyRemoteCommand(state, { type: "timer.pause" });
  assert.equal(remoteView(state).timerRunning, false);
  state = applyRemoteCommand(state, { type: "traffic.set", level: "whisper" });
  assert.equal(remoteView(state).traffic, "whisper");
  state = applyRemoteCommand(state, { type: "board.nextPage" });
  assert.equal(state.classes[0]?.name, "W4-KLASSE");
  state = applyRemoteCommand(state, { type: "wheel.spin" });
  assert.ok(remoteView(state).wheelPick);
});

test("wave4: incomplete numio payload is rejected", () => {
  const bad = validateWorkspacePayload({ ...emptyState("da"), numio: { overlay: { json: "{}" } } });
  assert.ok(bad.some((issue) => issue.code === "numio-objs" || issue.code === "numio-json-parse"));
  const notObject = validateWorkspacePayload({ ...emptyState("da"), numio: [] });
  assert.ok(notObject.some((issue) => issue.code === "numio-not-object"));
  assert.equal(parseTafelJson('{"objs":[]}')?.objs.length, 0);
  const stored = writeNumioRecord({}, "overlay:a:b", { json: '{"objs":[]}', revision: 1 });
  assert.equal(readNumioRecord(stored, "overlay:a:b").revision, 1);
});

test("wave4: remote UI and Numio host are wired, OIDC stays unconfigured on this branch", () => {
  assert.match(remoteUi, /\/api\/remote\/command/);
  assert.match(remoteUi, /traffic.set/);
  assert.match(board, /NumioFrame/);
  assert.doesNotMatch(auth, /google|microsoft|oidc/i);
  assert.match(konto, /signOut/);
  assert.match(konto, /sso/);
  assert.match(presentSync, /isTeacherRemotePath/);
  assert.match(classroomState, /isTeacherRemotePath/);
  assert.match(classroomState, /unsaved\.current/);
  assert.match(classroomState, /if \(isTeacherRemotePath\(\)\) return;/);
  assert.match(classroomState, /saveTimer\.current = null;/);
  assert.match(nameWheel, /pickOnRemaining/);
  assert.doesNotMatch(nameWheel, /presentKey, state\.wheelPick/);
});

test("wave4 postgres: remote command persists, reload sees it, other teacher cannot change it", async () => {
  const a = await teacher("a");
  const b = await teacher("b");
  const start = classState("W4-A");
  const saved = await saveWorkspace(a.id, a.workspaceId, (await loadWorkspace(a.id, a.workspaceId)).revision, start);
  assert.equal(saved.ok, true);
  const applied = await applyRemoteCommandFor(a.id, a.workspaceId, { type: "traffic.set", level: "talk" });
  assert.equal(applied.ok, true);
  const view = await remoteStateFor(a.id, a.workspaceId);
  assert.equal(view.view.traffic, "talk");
  const reloaded = await loadWorkspace(a.id, a.workspaceId);
  assert.equal(remoteView(reloaded.state).traffic, "talk");
  await applyRemoteCommandFor(b.id, b.workspaceId, { type: "traffic.set", level: "quiet" });
  const stillA = await loadWorkspace(a.id, a.workspaceId);
  assert.equal(remoteView(stillA.state).traffic, "talk");
  const bState = await loadWorkspace(b.id, b.workspaceId);
  assert.notEqual(remoteView(bState.state).traffic, "talk");
});

test("wave4 postgres: incomplete remote command does not overwrite saved board state", async () => {
  const a = await teacher("payload");
  const start = classState("W4-KEEP");
  await saveWorkspace(a.id, a.workspaceId, (await loadWorkspace(a.id, a.workspaceId)).revision, start);
  await applyRemoteCommandFor(a.id, a.workspaceId, { type: "traffic.set", level: "whisper" });
  const before = await loadWorkspace(a.id, a.workspaceId);
  await assert.rejects(() => applyRemoteCommandFor(a.id, a.workspaceId, { type: "traffic.set" }), InvalidRemoteCommandError);
  const after = await loadWorkspace(a.id, a.workspaceId);
  assert.equal(after.revision, before.revision);
  assert.equal(remoteView(after.state).traffic, "whisper");
  assert.equal(after.state.classes[0]?.name, "W4-KEEP");
});

test("wave4 postgres: synthetic entitlement grant, expiry and revoke keep teaching data", async () => {
  const a = await teacher("ent");
  const start = classState("W4-ENT");
  await saveWorkspace(a.id, a.workspaceId, (await loadWorkspace(a.id, a.workspaceId)).revision, start);
  await query("insert into entitlements (id, subject_type, subject_id, source, status) values ($1,'user',$2,'manual','active')", [
    uid("ent"),
    a.id,
  ]);
  assert.equal((await entitlementsFor(a.id)).capabilities["product.skoleabc"], true);
  await query("update entitlements set ends_at = now() - interval '1 hour' where subject_id = $1 and source = 'manual'", [a.id]);
  const expired = await entitlementsFor(a.id);
  assert.equal(expired.capabilities["product.skoleabc"], false);
  assert.equal(expired.expiredKeepsData, true);
  const kept = await loadWorkspace(a.id, a.workspaceId);
  assert.equal(kept.state.classes[0]?.name, "W4-ENT");
  await query("update entitlements set status = 'revoked', ends_at = null where subject_id = $1 and source = 'manual'", [a.id]);
  assert.equal((await entitlementsFor(a.id)).capabilities["product.skoleabc"], false);
  const still = await loadWorkspace(a.id, a.workspaceId);
  assert.equal(still.state.classes[0]?.students.length, 2);
});

test("wave4 postgres: class create above the free cap is rejected without overwrite", async () => {
  const a = await teacher("cap");
  const start = classState("W4-CAP");
  await saveWorkspace(a.id, a.workspaceId, (await loadWorkspace(a.id, a.workspaceId)).revision, start);
  const loaded = await loadWorkspace(a.id, a.workspaceId);
  const tooMany = {
    ...loaded.state,
    classes: Array.from({ length: 21 }, (_, i) => ({
      id: uid("cls"),
      name: `Klasse ${i + 1}`,
      students: [{ id: uid("st"), name: "Elev 01" }],
    })),
  };
  await assert.rejects(() => saveWorkspace(a.id, a.workspaceId, loaded.revision, tooMany), /class-limit/);
  const after = await loadWorkspace(a.id, a.workspaceId);
  assert.equal(after.revision, loaded.revision);
  assert.equal(after.state.classes[0]?.name, "W4-CAP");
});

test("wave4: load repairs missing wheelPick", () => {
  const loaded = normalizeClassroomState({ ...emptyState("da"), wheelPick: undefined });
  assert.deepEqual(loaded.wheelPick, {});
});
