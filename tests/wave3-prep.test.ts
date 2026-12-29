import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { emptyState, normalizeClassroomState, type ClassroomState } from "../src/lib/classroom/storage.ts";
import { InvalidWorkspacePayloadError, validateWorkspacePayload } from "../src/lib/classroom/workspace-payload.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";

const lessonFlow = readFileSync("src/components/tools/LessonFlowTool.tsx", "utf8");
const videoTool = readFileSync("src/components/tools/VideoTool.tsx", "utf8");
const checklist = readFileSync("src/components/tools/StudioExtras.tsx", "utf8");
const bookshelf = readFileSync("src/components/tools/BookshelfTool.tsx", "utf8");
const weekPlan = readFileSync("src/components/tools/WeekPlanTool.tsx", "utf8");

test("wave3: teacher lesson editor can change minutes, reorder, and delete", () => {
  assert.match(lessonFlow, /stepMinutes/);
  assert.match(lessonFlow, /moveUp/);
  assert.match(lessonFlow, /deleteLesson/);
  assert.match(lessonFlow, /weekPlan/);
});

test("wave3: video setup persists on change, not only on blur", () => {
  assert.match(videoTool, /persist\(\{ link: next, title, before, after, pauses \}\)/);
  assert.match(videoTool, /persist\(\{ link, title: next, before, after, pauses \}\)/);
  assert.doesNotMatch(videoTool, /onBlur=\{\(\) => persist\(\)\}/);
});

test("wave3: checklist items can be edited and use stable ids", () => {
  assert.match(checklist, /t\.checklist\.edit/);
  assert.match(checklist, /uid\("chk"\)/);
});

test("wave3: bookshelf edit form can delete a book", () => {
  assert.match(bookshelf, /onDelete/);
  assert.match(weekPlan, /setDay/);
});

test("wave3: dangling week-plan lesson ids are cleared on load", () => {
  const loaded = normalizeClassroomState({
    ...emptyState("da"),
    lessons: [{ id: "les_keep", title: "Mandag", steps: [{ id: "st1", toolId: "dansk", title: "Dansk", minutes: 20 }] }],
    weekPlan: { man: "les_keep", tir: "les_missing", ons: null, tor: null, fre: null },
  });
  assert.equal(loaded.weekPlan.man, "les_keep");
  assert.equal(loaded.weekPlan.tir, null);
});

test("wave3: incomplete prep payloads are rejected", () => {
  const partial = validateWorkspacePayload({
    lessons: [{ id: "l1", title: "Time", steps: [{ id: "st1", toolId: "tavle", title: "Start", minutes: 5 }] }],
  });
  assert.ok(partial.some((issue) => issue.code === "classes-required-array"));

  const book = validateWorkspacePayload({
    ...emptyState("da"),
    books: { cls1: [{ title: "Uden id" }] },
  });
  assert.ok(book.some((issue) => issue.code === "book-id"));

  const checklistIssue = validateWorkspacePayload({
    ...emptyState("da"),
    checklist: [{ text: "Mangler id" }],
  });
  assert.ok(checklistIssue.some((issue) => issue.code === "checklist-id"));

  const video = validateWorkspacePayload({
    ...emptyState("da"),
    videoSetup: { link: "", title: "Klip", before: "", after: "", pauses: "nope" },
  });
  assert.ok(video.some((issue) => issue.code === "video-pauses-not-array"));

  const week = validateWorkspacePayload({
    ...emptyState("da"),
    weekPlan: "monday" as never,
  });
  assert.ok(week.some((issue) => issue.code === "weekPlan-required-object"));

  const minutes = validateWorkspacePayload({
    ...emptyState("da"),
    lessons: [{ id: "l1", title: "Time", steps: [{ id: "st1", toolId: "tavle", title: "Start" }] }],
  });
  assert.ok(minutes.some((issue) => issue.code === "step-minutes"));

  const complete = validateWorkspacePayload({
    ...emptyState("da"),
    lessons: [{ id: "l1", title: "Time", steps: [{ id: "st1", toolId: "dansk", title: "Dansk", minutes: 25 }] }],
    weekPlan: { man: "l1", tir: null, ons: null, tor: null, fre: null },
    books: { cls1: [{ id: "b1", title: "Bog", author: "A", pages: 12, color: "#000", month: "jan", reader: "Elev 01" }] },
    bookGoal: { cls1: 20 },
    checklist: [{ id: "c1", text: "Print", done: false }],
    brainFavs: ["stilleleg"],
    videoSetup: { link: "", title: "Klip", before: "Før", after: "Efter", pauses: [{ id: "p1", atSec: 30, question: "Hvad så I?" }] },
  });
  assert.deepEqual(complete, []);
});

test("wave3 (PostgreSQL): rejected prep payload does not overwrite saved teacher materials", async () => {
  const ts = Date.now();
  const uid = "usr_w3_" + ts;
  await query('insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true)', [
    uid,
    "Wave3 Teacher",
    uid + "@example.test",
  ]);
  const wsId = await ensurePersonalWorkspace(uid, "Wave3 Teacher");
  try {
    const original: ClassroomState = {
      ...emptyState("da"),
      classes: [{ id: "cls_w3_" + ts, name: "W3 klasse", students: [{ id: "st_w3_" + ts, name: "Elev 01" }] }],
      activeClassId: "cls_w3_" + ts,
      lessons: [{ id: "les_w3_" + ts, title: "Beholdt lektion", steps: [{ id: "stp_w3_" + ts, toolId: "dansk", title: "Dansk", minutes: 25 }] }],
      weekPlan: { man: "les_w3_" + ts, tir: null, ons: null, tor: null, fre: null },
      books: {
        ["cls_w3_" + ts]: [{ id: "book_w3_" + ts, title: "Beholdt bog", author: "A", pages: 40, color: "#000", month: "jan", reader: "Elev 01" }],
      },
      bookGoal: { ["cls_w3_" + ts]: 12 },
      checklist: [{ id: "chk_w3_" + ts, text: "Beholdt punkt", done: false }],
      brainFavs: ["stilleleg"],
      videoSetup: { link: "", title: "Beholdt video", before: "", after: "", pauses: [] },
      normalPages: {
        docs: [{ id: "np_w3_" + ts, title: "Beholdt side", text: "Tekst", createdAt: 10, updatedAt: 10, classId: "cls_w3_" + ts }],
        activeId: "np_w3_" + ts,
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
      books: { ["cls_w3_" + ts]: [{ title: "Overskriv" }] },
      checklist: [{ text: "Overskriv" }],
    } as unknown as ClassroomState;
    await assert.rejects(() => saveWorkspace(uid, wsId, saved.ok ? saved.revision : 1, broken), (error: unknown) => {
      assert.ok(error instanceof InvalidWorkspacePayloadError);
      return true;
    });

    const loaded = await loadWorkspace(uid, wsId);
    assert.equal(loaded.state.lessons[0]?.title, "Beholdt lektion");
    assert.equal(loaded.state.weekPlan.man, "les_w3_" + ts);
    assert.equal(loaded.state.books["cls_w3_" + ts]?.[0]?.title, "Beholdt bog");
    assert.equal(loaded.state.checklist[0]?.text, "Beholdt punkt");
    assert.equal(loaded.state.videoSetup.title, "Beholdt video");
    assert.equal(loaded.state.normalPages.docs[0]?.title, "Beholdt side");
    assert.equal(loaded.revision, saved.ok ? saved.revision : loaded.revision);

    const other = "usr_w3_b_" + ts;
    await query('insert into "user" (id, name, email, "emailVerified") values ($1,$2,$3,true)', [
      other,
      "Wave3 Other",
      other + "@example.test",
    ]);
    const otherWs = await ensurePersonalWorkspace(other, "Wave3 Other");
    const otherLoaded = await loadWorkspace(other, otherWs);
    assert.equal(otherLoaded.state.lessons.length, 0);
    assert.equal(otherLoaded.state.checklist.length, 0);
    await assert.rejects(() => loadWorkspace(other, wsId), /forbidden/);
    await query('delete from "user" where id = $1', [other]);
  } finally {
    await query('delete from "user" where id = $1', [uid]);
  }
});

test.after(async () => {
  await getPool().end();
});
