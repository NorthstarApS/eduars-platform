import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { catchUpCountdown, catchUpSchedule, remainingFromEnd, scheduleSnapshot } from "../src/lib/classroom/timer.ts";
import {
  __resetRoomsForTests,
  createRoom,
  getRoom,
  joinStudent,
  postEvent,
  validateLiveEvent,
} from "../src/lib/classroom/rooms.ts";

test("countdown catch-up uses the end timestamp after a hidden gap", () => {
  const endsAt = 1_000_000;
  assert.equal(remainingFromEnd(endsAt, 997_000), 3_000);
  const mid = catchUpCountdown(endsAt, 12_000, 997_500);
  assert.equal(mid.remainMs, 2_500);
  assert.equal(mid.running, true);
  const done = catchUpCountdown(endsAt, 12_000, 1_000_400);
  assert.equal(done.remainMs, 0);
  assert.equal(done.done, true);
  const paused = catchUpCountdown(null, 4_200, 1_050_000);
  assert.equal(paused.remainMs, 4_200);
  assert.equal(paused.running, false);
});

test("day-plan catch-up advances the current block after a hidden gap", () => {
  const blocks = [
    { id: "b1", title: "WAVE1-SAMLING", durationMs: 10_000 },
    { id: "b2", title: "WAVE1-VAERKSTED", durationMs: 20_000 },
    { id: "b3", title: "WAVE1-OPRYDNING", durationMs: 5_000 },
  ];
  const start = 5_000_000;
  const before = catchUpSchedule(blocks, start, start + 3_000);
  assert.equal(before.block?.title, "WAVE1-SAMLING");
  const after = catchUpSchedule(blocks, start, start + 12_000);
  assert.equal(after.block?.title, "WAVE1-VAERKSTED");
  assert.equal(after.remainingMs, 18_000);
  const paused = catchUpSchedule(blocks, start, start + 40_000, 0, start + 4_000);
  assert.equal(paused.block?.title, "WAVE1-SAMLING");
  const finished = scheduleSnapshot(blocks, start, start + 40_000);
  assert.equal(finished.done, true);
});

test("timer studio exposes independently testable sound and catch-up hooks", () => {
  const studio = readFileSync("src/components/tools/TimerStudio.tsx", "utf8");
  const alert = readFileSync("src/lib/classroom/timer-alert.ts", "utf8");
  assert.match(studio, /playTimerCue\("start"\)/);
  assert.match(studio, /playTimerCue\("pause"\)/);
  assert.match(studio, /data-timer-sound-test/);
  assert.match(studio, /data-timer-caught-up-at/);
  assert.match(studio, /pageshow/);
  assert.match(studio, /visibilitychange/);
  assert.match(alert, /TimerSoundKind = "start" \| "pause" \| "end" \| "alert" \| "test"/);
  assert.match(alert, /readTimerAudioPeak/);
  assert.match(alert, /createAnalyser/);
});

test("incomplete live payloads fail without writing events", () => {
  __resetRoomsForTests();
  const room = createRoom("quiz", { title: "WAVE2" }, "teacher-a");
  const joined = joinStudent(room.code, "Elev 01");
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const before = getRoom(room.code)?.events.length ?? 0;
  assert.equal(validateLiveEvent("answer", {}).ok, false);
  assert.equal(validateLiveEvent("vote", { option: "x" }).ok, false);
  assert.equal(validateLiveEvent("word", { text: "   " }).ok, false);
  assert.equal(validateLiveEvent("exit", {}).ok, false);
  assert.equal(validateLiveEvent("note", { text: "" }).ok, false);
  assert.equal(validateLiveEvent("progress", { pct: 1.4 }).ok, false);
  assert.equal(postEvent(room.code, "answer", {}, joined.student.id).ok, false);
  assert.equal(postEvent(room.code, "vote", { option: -1 }, joined.student.id).ok, false);
  assert.equal(postEvent(room.code, "word", { text: "" }, joined.student.id).ok, false);
  assert.equal(getRoom(room.code)?.events.length, before);
  const ok = postEvent(room.code, "answer", { option: 1, qIndex: 0 }, joined.student.id);
  assert.equal(ok.ok, true);
  const legacy = postEvent(room.code, "answer", { choice: 2, q: 1 }, joined.student.id);
  assert.equal(legacy.ok, true);
  const stored = getRoom(room.code);
  assert.equal(stored?.events.filter((event) => event.type === "answer").length, 2);
});

test("RoomLobby republishes typing payload and student typing restore keeps text", () => {
  const lobby = readFileSync("src/components/classroom/RoomLobby.tsx", "utf8");
  const join = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
  assert.match(lobby, /JSON\.stringify\(payload\)/);
  assert.match(lobby, /patchLiveRoom/);
  assert.match(join, /text: value\.slice\(0, 500\)/);
  assert.match(join, /last\?\.body\.text/);
});
