import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  __resetRoomsForTests,
  createRoom,
  joinStudent,
  postEvent,
  publicRoom,
} from "../src/lib/classroom/rooms.ts";
import { emptyState, normalizeClassExit, normalizeClassroomState } from "../src/lib/classroom/storage.ts";

const extras = readFileSync("src/components/tools/StudioExtras.tsx", "utf8");
const lobby = readFileSync("src/components/classroom/RoomLobby.tsx", "utf8");
const studentJoin = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
const lessonLive = readFileSync("src/components/classroom/LessonLive.tsx", "utf8");
const storage = readFileSync("src/lib/classroom/storage.ts", "utf8");
const css = readFileSync("src/styles/classroom.css", "utf8");

test("lesson exit ticket stays on the lesson room and restores a saved classroom exit", () => {
  assert.match(extras, /if \(lesson\) return;/, "ExitTicketTool must not resume a standalone exit room during a lesson");
  assert.match(extras, /data-exit-tool="1"/);
  assert.match(extras, /classExit/);
  assert.match(extras, /lesson\?\.handle \?\? standalone/, "Lesson exit must publish onto the lesson handle");
  assert.match(extras, /activity: "exit"/);
  assert.match(lobby, /if \(kind === "lesson"\) return;/, "Lesson lobby must not replace a published exit payload");
  assert.match(studentJoin, /data-student-exit="1"/);
  assert.match(lessonLive, /activity === "exit"/, "LessonLive must not overwrite the exit prompt payload");
  assert.match(storage, /classExit: normalizeClassExit\(parsed\.classExit\)/, "Reload must restore the saved exit answers from the workspace snapshot");
});

test("normalizeClassExit keeps prompt and answers and repairs incomplete saved state", () => {
  const exit = normalizeClassExit({
    prompt: "Hvad tager du med fra timen?",
    answers: [
      { id: "el-1:1:broek", studentId: "el-1", author: "Elev 01", text: "Jeg husker broekerne", at: 1 },
      { id: "el-1:1:broek", studentId: "el-1", author: "Elev 01", text: "Jeg husker broekerne", at: 1 },
      { id: "", studentId: "el-2", author: "Elev 02", text: "mangler id", at: 2 },
      { id: "el-3:3:tom", studentId: "el-3", author: "Elev 03", text: "   ", at: 3 },
      { studentId: "el-4", text: "uden id" },
    ],
  });
  assert.ok(exit);
  assert.equal(exit?.prompt, "Hvad tager du med fra timen?");
  assert.equal(exit?.answers.length, 1);
  assert.equal(exit?.answers[0]?.text, "Jeg husker broekerne");
  const state = normalizeClassroomState({ ...emptyState("da"), classExit: exit }, "da");
  assert.equal(state.classExit?.answers.length, 1);
  assert.equal(normalizeClassExit("nope"), null);
  assert.equal(normalizeClassExit({ prompt: "", answers: [] }), null);
  assert.equal(normalizeClassroomState({ ...emptyState("da"), classExit: { answers: "bad" } }, "da").classExit, null);
});

test("student exit answers stay as separate live events so the teacher can read each text", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "exit", prompt: "Hvad tager du med?" });
  const first = joinStudent(room.code, "Elev 01");
  const second = joinStudent(room.code, "Elev 02");
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  if (!first.ok || !second.ok) return;
  assert.equal(postEvent(room.code, "exit", { text: "Jeg husker broekerne", author: "Elev 01" }, first.student.id).ok, true);
  assert.equal(postEvent(room.code, "exit", { text: "Jeg husker evidens", author: "Elev 02" }, second.student.id).ok, true);
  const answers = publicRoom(room).events.filter((event) => event.type === "exit");
  assert.equal(answers.length, 2);
  assert.equal(answers[0]?.body.text, "Jeg husker broekerne");
  assert.equal(answers[1]?.body.text, "Jeg husker evidens");
});

test("lesson exit overlay keeps the prompt and Luk værktøj reachable at 390", () => {
  assert.match(extras, /data-exit-prompt-input="1"/);
  assert.match(extras, /data-exit-answers="1"/);
  assert.match(css, /\.edu-lesson-live\[data-lesson-activity="exit"\] \.edu-lesson-bar \{[\s\S]*top:\s*0/, "The 390 lesson exit bar must stick to the lesson-live top");
  assert.match(css, /\.edu-lesson-live\[data-lesson-activity="exit"\] \.edu-board-wrap:has\(\.edu-board-overlay\) \{[\s\S]*min-height:\s*0/);
  assert.match(css, /textarea\[data-exit-prompt-input="1"\][\s\S]*white-space:\s*pre-wrap/, "The exit prompt must wrap instead of clipping");
  assert.match(css, /\.edu-lesson-live \[data-exit-tool="1"\] \{[\s\S]*grid-template-columns:\s*minmax\(240px,\s*320px\) 1fr/, "Desktop lesson exit keeps prompt beside the answers");
});
