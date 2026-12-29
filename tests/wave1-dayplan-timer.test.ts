import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dayPlanStorageKey, dayPlanToRestore, normalizeDayPlan } from "../src/lib/classroom/dayplan.ts";
import { emptyState, normalizeClassroomState, type ClassroomState, type DayPlan } from "../src/lib/classroom/storage.ts";
import { remainingFromEnd, scheduleSnapshot } from "../src/lib/classroom/timer.ts";
import { mergeWorkspaceStates } from "../src/lib/classroom/workspace-conflict.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";

test("day plan restore keeps titled blocks and run state", () => {
  const plan = normalizeDayPlan({
    title: "Tirsdag 4.B",
    blocks: [
      { id: "b1", title: "WAVE1-SAMLING", durationMs: 120_000 },
      { id: "b2", title: "WAVE1-ARBEJDE", durationMs: 300_000 },
    ],
    updatedAt: 10,
    run: { startedAt: 50, pausedMs: 5, pauseMark: null },
  });
  assert.ok(plan);
  assert.equal(plan?.title, "Tirsdag 4.B");
  assert.equal(plan?.blocks[0]?.title, "WAVE1-SAMLING");
  assert.equal(plan?.run?.startedAt, 50);
  assert.equal(dayPlanStorageKey(null), "none");
  assert.equal(dayPlanToRestore({ blocks: [] }), null);
});

test("normalizeClassroomState keeps dayPlans from older snapshots as empty", () => {
  const parsed = emptyState("da") as ClassroomState;
  delete (parsed as { dayPlans?: unknown }).dayPlans;
  const next = normalizeClassroomState(parsed, "da");
  assert.deepEqual(next.dayPlans, {});
});

test("schedule snapshot advances across saved day-plan blocks", () => {
  const blocks = [
    { id: "b1", title: "WAVE1-SAMLING", durationMs: 10_000 },
    { id: "b2", title: "WAVE1-ARBEJDE", durationMs: 20_000 },
  ];
  const start = 1_000_000;
  const first = scheduleSnapshot(blocks, start, start + 3_000);
  assert.equal(first.block?.title, "WAVE1-SAMLING");
  const second = scheduleSnapshot(blocks, start, start + 12_000);
  assert.equal(second.block?.title, "WAVE1-ARBEJDE");
  assert.equal(remainingFromEnd(start + 5_000, start + 1_000), 4_000);
});

test("workspace merge keeps day plans from both sides", () => {
  const localPlan: DayPlan = {
    title: "Lokal",
    blocks: [{ id: "b1", title: "Lokal blok", durationMs: 60_000 }],
    updatedAt: 2,
    run: null,
  };
  const serverPlan: DayPlan = {
    title: "Server",
    blocks: [{ id: "b2", title: "Server blok", durationMs: 60_000 }],
    updatedAt: 1,
    run: null,
  };
  const local = { ...emptyState("da"), dayPlans: { cls_local: localPlan } };
  const server = { ...emptyState("da"), dayPlans: { cls_server: serverPlan } };
  const merged = mergeWorkspaceStates(local, server);
  assert.equal(merged.dayPlans.cls_local?.title, "Lokal");
  assert.equal(merged.dayPlans.cls_server?.title, "Server");
});

test("TimerStudio persists day plans and countdown reset", () => {
  const src = readFileSync("src/components/tools/TimerStudio.tsx", "utf8");
  assert.match(src, /dayPlans/);
  assert.match(src, /saveDayPlan/);
  assert.match(src, /persistCountdown/);
  assert.match(src, /visibilitychange/);
  assert.match(src, /unlockTimerAudio/);
  assert.match(src, /#dagsplan|dagsplan/);
});

test("day-plan and station clocks stay inside stretched layout columns", () => {
  const css = readFileSync("src/styles/classroom.css", "utf8");
  assert.match(css, /\.edu-timer-page \.edu-stage\.edu-clay-stage\.edu-schedule-stage[\s\S]*align-items:\s*stretch/);
  assert.match(css, /\.edu-timer-page \.edu-stage\.edu-clay-stage\.edu-station-stage[\s\S]*align-items:\s*stretch/);
  assert.match(css, /\.edu-schedule-stage \.edu-clock-face[\s\S]*max-width:\s*100%/);
  assert.match(css, /\.edu-station-stage \.edu-clock-face[\s\S]*max-width:\s*100%/);
  assert.match(css, /\.edu-schedule-layout[\s\S]*align-self:\s*stretch/);
  assert.match(css, /\.edu-station-layout[\s\S]*minmax\(220px,\s*0\.78fr\)/);
  assert.match(css, /\[data-mode="classroom"\] \.edu-timer-page \.edu-adaptive[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("dayPlans persist in workspace_snapshots.state", async () => {
  const ts = Date.now();
  const userId = "usr_wave1_" + ts;
  await query(
    'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$2,$3,true,now(),now())',
    [userId, "Wave1 Teacher", userId + "@example.test"],
  );
  const wsId = await ensurePersonalWorkspace(userId);
  const classId = "cls_wave1_" + ts;
  const studentId = "st_wave1_" + ts;
  const state: ClassroomState = {
    ...emptyState("da"),
    classes: [{ id: classId, name: "WAVE1-DAGSPLAN", students: [{ id: studentId, name: "Elev 01" }] }],
    activeClassId: classId,
    dayPlans: {
      [classId]: {
        title: "WAVE1-DAGSPLAN-TITEL",
        blocks: [
          { id: "b1", title: "WAVE1-SAMLING", durationMs: 180_000 },
          { id: "b2", title: "WAVE1-VAERKSTED", durationMs: 420_000 },
        ],
        updatedAt: ts,
        run: { startedAt: null, pausedMs: 0, pauseMark: null },
      },
    },
  };
  const first = await saveWorkspace(userId, wsId, 0, emptyState("da"));
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const saved = await saveWorkspace(userId, wsId, first.revision, state);
  assert.equal(saved.ok, true);
  const loaded = await loadWorkspace(userId, wsId);
  assert.equal(loaded.state.dayPlans?.[classId]?.title, "WAVE1-DAGSPLAN-TITEL");
  assert.equal(loaded.state.dayPlans?.[classId]?.blocks[1]?.title, "WAVE1-VAERKSTED");
  await getPool().end();
});
