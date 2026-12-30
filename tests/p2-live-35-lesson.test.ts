import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  __resetRoomsForTests,
  createRoom,
  joinStudent,
  leaveStudent,
  postEvent,
  publicRoom,
} from "../src/lib/classroom/rooms.ts";

const wallTool = readFileSync("src/components/tools/WallTool.tsx", "utf8");
const extras = readFileSync("src/components/tools/StudioExtras.tsx", "utf8");
const lessonLive = readFileSync("src/components/classroom/LessonLive.tsx", "utf8");
const quizTool = readFileSync("src/components/tools/QuizTool.tsx", "utf8");
const lessonFlow = readFileSync("src/components/tools/LessonFlowTool.tsx", "utf8");
const boardTool = readFileSync("src/components/tools/BoardTool.tsx", "utf8");
const liveHttp = readFileSync("src/server/live-http.server.ts", "utf8");
const eventRoute = readFileSync("src/routes/api/live/event.ts", "utf8");
const leaveRoute = readFileSync("src/routes/api/live/leave.ts", "utf8");

test("lesson wall reads notes from the lesson room instead of opening a second wall room", () => {
  assert.match(wallTool, /useLessonLive/, "WallTool must join the lesson live context");
  assert.match(wallTool, /lesson \? \(/, "WallTool must not open a separate wall lobby during a lesson");
  assert.match(wallTool, /ingest\(lesson\.room\)/, "WallTool must ingest notes posted to the lesson room");
});

test("lesson poll and word cloud publish onto the lesson room", () => {
  assert.match(extras, /activity: "poll"/, "PollTool must publish poll activity to the lesson room");
  assert.match(extras, /activity: "cloud"/, "WordCloudTool must publish cloud activity to the lesson room");
  assert.match(extras, /edu-panel keep[\s\S]*t\.cloud\.prompt/, "Word cloud prompt must stay visible in classroom lesson mode");
  assert.match(extras, /if \(lesson\) return;/, "PollTool must not resume a standalone poll room during a lesson");
  assert.match(extras, /classPoll/, "PollTool must persist the open poll and votes in classroom state");
  assert.match(extras, /classCloud/, "WordCloudTool must persist the prompt and submitted words in classroom state");
  assert.match(
    lessonLive,
    /activity === "poll" \|\| activity === "cloud" \|\| activity === "wall"/,
    "LessonLive must not overwrite poll, cloud or wall payloads with a title-only patch",
  );
});

test("lesson overlay still renders when the teacher has not created a board yet", () => {
  assert.match(boardTool, /if \(lessonChrome\)/, "A live lesson must still show the step tool when no board exists");
  assert.match(boardTool, /overlayDialog/, "BoardTool must reuse the same overlay for lesson steps");
});

test("lesson quiz prefers the teacher’s own quiz and ending a lesson stores the teaching run", () => {
  assert.match(quizTool, /ownReady\[0\] \?\? ready\[0\]/, "Lesson quiz should start the teacher’s own quiz when one exists");
  assert.match(lessonFlow, /status: "ended"/, "Ending a lesson must persist the teaching run as ended");
});

test("live HTTP exposes student event and leave so a class can answer without only joining", () => {
  assert.match(liveHttp, /export async function eventHttpRoom/);
  assert.match(liveHttp, /export async function leaveHttpRoom/);
  assert.match(eventRoute, /\/api\/live\/event/);
  assert.match(leaveRoute, /\/api\/live\/leave/);
});

test("a 35-student lesson room keeps every answer in the public event window", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "quiz", title: "QA-LIVE-35" });
  for (let i = 1; i <= 35; i++) {
    const joined = joinStudent(room.code, `Elev ${String(i).padStart(2, "0")}`);
    assert.equal(joined.ok, true);
    if (!joined.ok) return;
    const answered = postEvent(room.code, "answer", { option: i % 2, qIndex: 0 }, joined.student.id);
    assert.equal(answered.ok, true);
    const noted = postEvent(room.code, "note", { id: `${joined.student.id}-n`, text: `seddel ${i}`, author: joined.student.name }, joined.student.id);
    assert.equal(noted.ok, true);
    const voted = postEvent(room.code, "vote", { option: i % 2 }, joined.student.id);
    assert.equal(voted.ok, true);
    const worded = postEvent(room.code, "word", { text: "sammen" }, joined.student.id);
    assert.equal(worded.ok, true);
    const exited = postEvent(room.code, "exit", { text: `exit ${i}`, author: joined.student.name }, joined.student.id);
    assert.equal(exited.ok, true);
  }
  const pub = publicRoom(room);
  assert.equal(pub.students.length, 35);
  assert.equal(pub.events.filter((event) => event.type === "answer").length, 35);
  assert.equal(pub.events.filter((event) => event.type === "note").length, 35);
  assert.equal(pub.events.filter((event) => event.type === "vote").length, 35);
  assert.equal(pub.events.filter((event) => event.type === "word").length, 35);
  assert.equal(pub.events.filter((event) => event.type === "exit").length, 35);
});

test("a disconnected student reconnects with the same id and the class stays at 35", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "quiz", title: "QA-LIVE-35-RECONNECT" });
  const ids: string[] = [];
  for (let i = 1; i <= 35; i++) {
    const joined = joinStudent(room.code, `Elev ${String(i).padStart(2, "0")}`);
    assert.equal(joined.ok, true);
    if (!joined.ok) return;
    ids.push(joined.student.id);
  }
  const left = leaveStudent(room.code, ids[0]!);
  assert.equal(left.ok, true);
  const afterLeave = publicRoom(room);
  assert.equal(afterLeave.students.length, 35);
  assert.equal(afterLeave.students.filter((student) => student.connected !== false).length, 34);
  const rejoined = joinStudent(room.code, "Elev 01", ids[0]);
  assert.equal(rejoined.ok, true);
  if (!rejoined.ok) return;
  assert.equal(rejoined.student.id, ids[0]);
  const after = publicRoom(room);
  assert.equal(after.students.length, 35);
  assert.equal(after.students.filter((student) => student.connected !== false).length, 35);
  assert.equal(after.events.filter((event) => event.type === "leave").length, 1);
  assert.equal(after.events.filter((event) => event.type === "reconnect").length, 1);
});

test("an incomplete answer is rejected and does not overwrite a stored valid answer", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "quiz", title: "QA-LIVE-35-PAYLOAD" });
  const joined = joinStudent(room.code, "Elev 01");
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const valid = postEvent(room.code, "answer", { option: 1, qIndex: 0 }, joined.student.id);
  assert.equal(valid.ok, true);
  const before = publicRoom(room);
  const invalid = postEvent(room.code, "answer", {}, joined.student.id);
  assert.equal(invalid.ok, false);
  if (invalid.ok) return;
  assert.equal(invalid.error, "invalid-event");
  const after = publicRoom(room);
  assert.equal(after.events.filter((event) => event.type === "answer").length, 1);
  assert.equal(after.events.find((event) => event.type === "answer")?.body.option, 1);
  assert.equal(after.events.length, before.events.length);
});
