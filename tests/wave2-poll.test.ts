import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  __resetRoomsForTests,
  createRoom,
  joinStudent,
  postEvent,
  publicRoom,
  studentViewRoom,
} from "../src/lib/classroom/rooms.ts";
import { emptyState, normalizeClassPoll, normalizeClassroomState } from "../src/lib/classroom/storage.ts";

const extras = readFileSync("src/components/tools/StudioExtras.tsx", "utf8");
const lobby = readFileSync("src/components/classroom/RoomLobby.tsx", "utf8");
const studentJoin = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
const roomsSrc = readFileSync("src/lib/classroom/rooms.ts", "utf8");

test("lesson poll stays on the lesson room and restores a saved classroom poll", () => {
  assert.match(extras, /if \(lesson\) return;/, "PollTool must not resume a standalone poll room during a lesson");
  assert.match(extras, /data-poll-tool="1"/);
  assert.match(extras, /classPoll/);
  assert.match(extras, /lesson\?\.handle \?\? standalone/, "Lesson poll must publish onto the lesson handle");
  assert.match(lobby, /if \(kind === "lesson"\) return;/, "Lesson lobby must not replace a published poll payload");
  assert.match(studentJoin, /data-student-poll="1"/);
  assert.match(roomsSrc, /already-voted/);
});

test("normalizeClassPoll keeps one vote per student and drops out-of-range options", () => {
  const poll = normalizeClassPoll({
    question: "Hvilken vej?",
    options: ["Nord", "Syd", "Vest"],
    open: true,
    votes: [
      { studentId: "el-1", option: 0, at: 1 },
      { studentId: "el-1", option: 2, at: 2 },
      { studentId: "el-2", option: 9, at: 3 },
      { studentId: "el-3", option: 1, at: 4 },
    ],
  });
  assert.ok(poll);
  assert.equal(poll?.votes.length, 2);
  assert.equal(poll?.votes[0]?.option, 0);
  assert.equal(poll?.votes[1]?.studentId, "el-3");
  const state = normalizeClassroomState({ ...emptyState("da"), classPoll: poll }, "da");
  assert.equal(state.classPoll?.question, "Hvilken vej?");
  assert.equal(state.classPoll?.votes.length, 2);
});

test("a student vote is counted once and a second vote cannot inflate the poll", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", {
    activity: "poll",
    question: "Hvilken vej?",
    options: ["Nord", "Syd", "Vest"],
  });
  const first = joinStudent(room.code, "Elev 01");
  const second = joinStudent(room.code, "Elev 02");
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  if (!first.ok || !second.ok) return;
  const voteA = postEvent(room.code, "vote", { option: 0 }, first.student.id);
  const voteB = postEvent(room.code, "vote", { option: 2 }, second.student.id);
  assert.equal(voteA.ok, true);
  assert.equal(voteB.ok, true);
  const again = postEvent(room.code, "vote", { option: 1 }, first.student.id);
  assert.equal(again.ok, false);
  if (again.ok) return;
  assert.equal(again.error, "already-voted");
  const missing = postEvent(room.code, "vote", { option: 1 });
  assert.equal(missing.ok, false);
  const tooHigh = postEvent(room.code, "vote", { option: 3 }, second.student.id);
  assert.equal(tooHigh.ok, false);
  const pub = publicRoom(room);
  const votes = pub.events.filter((event) => event.type === "vote");
  assert.equal(votes.length, 2);
  assert.equal(votes.filter((event) => event.body.option === 0).length, 1);
  assert.equal(votes.filter((event) => event.body.option === 2).length, 1);
  assert.equal(votes.filter((event) => event.body.option === 1).length, 0);
});

test("student poll view still hides wall notes and keeps the student's own vote event", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "poll", question: "Klar?", options: ["Ja", "Nej", "Ved ikke"] });
  const joined = joinStudent(room.code, "Elev 01");
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  postEvent(room.code, "vote", { option: 1 }, joined.student.id);
  postEvent(room.code, "note", { id: "n1", text: "hemmelig", author: "Elev 01" }, joined.student.id);
  const view = studentViewRoom(publicRoom(room));
  assert.equal(view.events.some((event) => event.type === "note"), false);
  assert.equal(view.events.some((event) => event.type === "vote" && event.body.studentId === joined.student.id), true);
});
