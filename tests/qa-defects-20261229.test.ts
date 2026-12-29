import assert from "node:assert/strict";
import test from "node:test";
import { formGroups } from "../src/lib/classroom/groups.ts";
import { gridSizeForCount } from "../src/lib/classroom/seating.ts";
import {
  emptyState,
  normalizeClassroomState,
  normalizeGroupSettings,
  type ClassroomState,
} from "../src/lib/classroom/storage.ts";
import { validateWorkspacePayload } from "../src/lib/classroom/workspace-payload.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";
import { InvalidWorkspacePayloadError } from "../src/lib/classroom/workspace-payload.ts";

test("QA-P1-001: board favorites and recent widgets live in workspace state, not a UI-only list", () => {
  const state = normalizeClassroomState({
    ...emptyState("da"),
    boardWidgetFavs: ["timer", "dice"],
    boardWidgetRecent: ["dice", "clock"],
  });
  assert.deepEqual(state.boardWidgetFavs, ["timer", "dice"]);
  assert.deepEqual(state.boardWidgetRecent, ["dice", "clock"]);
});

test("QA-P2-001/002: missing saved/mode/size/count normalize without dropping saved groups", () => {
  const incomplete = normalizeGroupSettings({
    saved: [{ id: "gs1", name: "Hold A", createdAt: 1, groups: [["s1", "s2"]] }],
  } as never);
  assert.equal(incomplete.mode, "count");
  assert.equal(incomplete.size, 4);
  assert.equal(incomplete.count, 4);
  assert.equal(incomplete.saved.length, 1);
  assert.equal(incomplete.saved[0]?.name, "Hold A");

  const missingSaved = normalizeGroupSettings({ mode: "size", size: 3 } as never);
  assert.deepEqual(missingSaved.saved, []);
  assert.equal(missingSaved.mode, "size");
  assert.equal(missingSaved.size, 3);
  assert.equal(missingSaved.count, 4);

  const loaded = normalizeClassroomState({
    ...emptyState("da"),
    groupSettings: { cls1: { saved: undefined } as never },
  });
  assert.deepEqual(loaded.groupSettings.cls1?.saved, []);
  assert.equal(loaded.groupSettings.cls1?.count, 4);
});

test("QA-P2-002: mix works for 28 students when size/count were missing", () => {
  const ids = Array.from({ length: 28 }, (_, i) => `s${i + 1}`);
  const result = formGroups({
    studentIds: ids,
    mode: undefined as never,
    size: undefined as never,
    count: undefined as never,
    rules: [],
    locks: [],
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  const placed = result.groups.flat();
  assert.equal(placed.length, 28);
  assert.equal(new Set(placed).size, 28);
});

test("QA-P2-003: seating grid has a desk for each of 28 students", () => {
  const size = gridSizeForCount(28);
  assert.ok(size.cols * size.rows >= 28);
  assert.ok(size.cols >= 4 && size.rows >= 4);
});

test("QA-P2-006: wheel landing matches the chosen slice for 28 students", async () => {
  const { landingIndex, nextWheelRotation } = await import("../src/components/classroom/Wheel.tsx");
  let rot = 17;
  for (const index of [0, 1, 7, 13, 27]) {
    rot = nextWheelRotation(rot, index, 28);
    assert.equal(landingIndex(rot, 28), index);
  }
});

test("QA-P2-007: incomplete lesson or page payloads are rejected before save", () => {
  const missingTool = validateWorkspacePayload({
    lessons: [{ id: "l1", title: "Time", steps: [{ id: "st1", title: "Start", minutes: 5 }] }],
  });
  assert.ok(missingTool.some((issue) => issue.code === "step-tool-id"));

  const missingCreated = validateWorkspacePayload({
    normalPages: { docs: [{ id: "p1", title: "Tekst", text: "Hej" }] },
  });
  assert.ok(missingCreated.some((issue) => issue.code === "page-created-at"));

  const complete = validateWorkspacePayload({
    ...emptyState("da"),
    lessons: [{ id: "l1", title: "Time", steps: [{ id: "st1", toolId: "tavle", title: "Start", minutes: 5 }] }],
    normalPages: {
      docs: [{ id: "p1", title: "Tekst", text: "Hej", createdAt: 1, updatedAt: 1, classId: null }],
      activeId: "p1",
      ruleId: "da-2400-chars",
      customLength: 2400,
      customUnit: "chars-with-spaces",
      trash: [],
    },
  });
  assert.deepEqual(complete, []);
});

test("QA-P2-007 (PostgreSQL): rejected payload does not overwrite previously saved workspace", async () => {
  const ts = Date.now();
  const uid = "usr_qa_p27_" + ts;
  await query('insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true)', [
    uid,
    "QA P27",
    uid + "@example.test",
  ]);
  const wsId = await ensurePersonalWorkspace(uid, "QA P27");
  try {
    const original: ClassroomState = {
      ...emptyState("da"),
      classes: [{ id: "cls_keep_" + ts, name: "Beholdt klasse", students: [{ id: "st_keep_" + ts, name: "Elev 01" }] }],
      activeClassId: "cls_keep_" + ts,
      lessons: [{ id: "les_keep_" + ts, title: "Beholdt lektion", steps: [{ id: "stp_keep_" + ts, toolId: "tavle", title: "Start", minutes: 5 }] }],
      normalPages: {
        docs: [{ id: "np_keep_" + ts, title: "Beholdt side", text: "Tekst", createdAt: 10, updatedAt: 10, classId: "cls_keep_" + ts }],
        activeId: "np_keep_" + ts,
        ruleId: "da-2400-chars",
        customLength: 2400,
        customUnit: "chars-with-spaces",
        trash: [],
      },
    };
    const saved = await saveWorkspace(uid, wsId, 0, original);
    assert.equal(saved.ok, true);

    const broken = {
      ...original,
      lessons: [{ id: "les_keep_" + ts, title: "Overskriv", steps: [{ id: "stp_keep_" + ts, title: "Start", minutes: 5 }] }],
    } as unknown as ClassroomState;
    await assert.rejects(() => saveWorkspace(uid, wsId, saved.ok ? saved.revision : 1, broken), (error: unknown) => {
      assert.ok(error instanceof InvalidWorkspacePayloadError);
      return true;
    });

    const loaded = await loadWorkspace(uid, wsId);
    assert.equal(loaded.state.classes[0]?.name, "Beholdt klasse");
    assert.equal(loaded.state.lessons[0]?.title, "Beholdt lektion");
    assert.equal(loaded.state.normalPages.docs[0]?.title, "Beholdt side");
    assert.equal(loaded.revision, saved.ok ? saved.revision : loaded.revision);
  } finally {
    await query('delete from "user" where id = $1', [uid]);
  }
});

test("QA-P1-001 (PostgreSQL): board favorites persist per teacher and stay isolated", async () => {
  const uidA = "usr_qa_fav_a_" + Date.now();
  const uidB = "usr_qa_fav_b_" + Date.now();
  await query('insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true), ($4,$5,$6,true)', [
    uidA,
    "Fav A",
    uidA + "@example.test",
    uidB,
    "Fav B",
    uidB + "@example.test",
  ]);
  const wsA = await ensurePersonalWorkspace(uidA, "Fav A");
  const wsB = await ensurePersonalWorkspace(uidB, "Fav B");
  try {
    const stateA: ClassroomState = {
      ...emptyState("da"),
      boardWidgetFavs: ["timer", "noise"],
      boardWidgetRecent: ["noise", "timer"],
    };
    const savedA = await saveWorkspace(uidA, wsA, 0, stateA);
    assert.equal(savedA.ok, true);
    const loadedA = await loadWorkspace(uidA, wsA);
    assert.deepEqual(loadedA.state.boardWidgetFavs, ["timer", "noise"]);
    assert.deepEqual(loadedA.state.boardWidgetRecent, ["noise", "timer"]);

    const loadedB = await loadWorkspace(uidB, wsB);
    assert.deepEqual(loadedB.state.boardWidgetFavs ?? [], []);
    await assert.rejects(() => loadWorkspace(uidB, wsA), /forbidden|unauthenticated|workspace/i);
  } finally {
    await query('delete from "user" where id = $1 or id = $2', [uidA, uidB]);
  }
});

test.after(async () => {
  await getPool().end();
});
