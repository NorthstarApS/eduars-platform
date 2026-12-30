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
import { emptyState, normalizeClassSprint, normalizeClassroomState } from "../src/lib/classroom/storage.ts";

const typing = readFileSync("src/components/tools/TypingRaceTool.tsx", "utf8");
const lobby = readFileSync("src/components/classroom/RoomLobby.tsx", "utf8");
const studentJoin = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
const lessonLive = readFileSync("src/components/classroom/LessonLive.tsx", "utf8");
const storage = readFileSync("src/lib/classroom/storage.ts", "utf8");
const css = readFileSync("src/styles/classroom.css", "utf8");

test("lesson skriveraes stays on the lesson room and restores saved classroom writing", () => {
  assert.match(typing, /if \(lesson\) return;/, "TypingRaceTool must not resume a standalone typing room during a lesson");
  assert.match(typing, /data-sprint-tool="1"/);
  assert.match(typing, /classSprint/);
  assert.match(typing, /lesson\?\.handle \?\? standalone/, "Lesson skriveraes must publish onto the lesson handle");
  assert.match(typing, /activity: "typing"/);
  assert.match(lobby, /if \(kind === "lesson"\) return;/, "Lesson lobby must not replace a published typing payload");
  assert.match(studentJoin, /data-student-typing="1"/);
  assert.match(lessonLive, /activity === "typing"/, "LessonLive must not overwrite the typing passage payload");
  assert.match(storage, /classSprint: normalizeClassSprint\(parsed\.classSprint\)/, "Reload must restore saved writing from the workspace snapshot");
});

test("normalizeClassSprint keeps passage and writings and repairs incomplete saved state", () => {
  const sprint = normalizeClassSprint({
    passageId: "skoven",
    title: "Morgenskov",
    text: "Lyset falder mellem bøgene.",
    writings: [
      { id: "el-1", studentId: "el-1", author: "Elev 01", text: "W2SKRIV tekst 01", pct: 0.4, wpm: 12, acc: 0.9, at: 1 },
      { id: "el-1", studentId: "el-1", author: "Elev 01", text: "W2SKRIV tekst 01", pct: 0.4, wpm: 12, acc: 0.9, at: 1 },
      { id: "", studentId: "el-2", author: "Elev 02", text: "mangler id", at: 2 },
      { id: "el-3", studentId: "el-3", author: "Elev 03", text: "   ", at: 3 },
      { studentId: "el-4", text: "uden id men med elev" },
    ],
  });
  assert.ok(sprint);
  assert.equal(sprint?.text, "Lyset falder mellem bøgene.");
  assert.equal(sprint?.writings.length, 3);
  assert.equal(sprint?.writings[0]?.text, "W2SKRIV tekst 01");
  const state = normalizeClassroomState({ ...emptyState("da"), classSprint: sprint }, "da");
  assert.equal(state.classSprint?.writings.length, 3);
  assert.equal(normalizeClassSprint("nope"), null);
  assert.equal(normalizeClassSprint({ writings: "bad" }), null);
  assert.equal(normalizeClassroomState({ ...emptyState("da"), classSprint: { writings: "bad" } }, "da").classSprint, null);
});

test("student typing progress keeps the actual written text so the teacher can read it", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "typing", text: "Lyset falder mellem bøgene.", title: "Morgenskov" });
  const first = joinStudent(room.code, "Elev 01");
  const second = joinStudent(room.code, "Elev 02");
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  if (!first.ok || !second.ok) return;
  assert.equal(postEvent(room.code, "progress", { pct: 0.2, wpm: 10, acc: 1, text: "W2SKRIV tekst 01" }, first.student.id).ok, true);
  assert.equal(postEvent(room.code, "progress", { pct: 0.3, wpm: 11, acc: 1, text: "W2SKRIV tekst 02" }, second.student.id).ok, true);
  const writings = publicRoom(room).events.filter((event) => event.type === "progress");
  assert.equal(writings.length, 2);
  assert.equal(writings[0]?.body.text, "W2SKRIV tekst 01");
  assert.equal(writings[1]?.body.text, "W2SKRIV tekst 02");
});

test("lesson skriveraes overlay keeps Start turen and Luk værktøj reachable at 390", () => {
  assert.match(typing, /data-sprint-passage="1"/);
  assert.match(typing, /data-sprint-start="1"/);
  assert.match(typing, /data-sprint-writings="1"/);
  assert.match(css, /\.edu-lesson-live\[data-lesson-activity="typing"\] \.edu-lesson-bar \{[\s\S]*top:\s*0/, "The 390 lesson typing bar must stick to the lesson-live top");
  assert.match(css, /\.edu-lesson-live\[data-lesson-activity="typing"\] \.edu-board-wrap:has\(\.edu-board-overlay\) \{[\s\S]*min-height:\s*0/);
  assert.match(css, /\.edu-lesson-live \[data-sprint-tool="1"\] \{[\s\S]*grid-template-columns:\s*minmax\(240px,\s*320px\) 1fr/, "Desktop lesson skriveraes keeps setup beside the writings");
});
