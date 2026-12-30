import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { __resetRoomsForTests, createRoom, joinStudent, postEvent, publicRoom, setPayload, studentRoom } from "../src/lib/classroom/rooms.ts";

const wallTool = readFileSync("src/components/tools/WallTool.tsx", "utf8");
const studentJoin = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
const lessonLive = readFileSync("src/components/classroom/LessonLive.tsx", "utf8");
const storage = readFileSync("src/lib/classroom/storage.ts", "utf8");
const css = readFileSync("src/styles/classroom.css", "utf8");
const liveHttp = readFileSync("src/server/live-http.server.ts", "utf8");

test("lesson wall keeps moderation state and does not drop a later student note", () => {
  assert.match(wallTool, /wallRejected/, "Rejected or hidden notes must stay in classroom state");
  assert.match(wallTool, /knownNoteIds/, "Incoming notes must be merged against pending, approved and rejected ids");
  assert.match(wallTool, /wallPending: \[\.\.\.\(s\.wallPending \?\? \[\]\), \.\.\.incoming\]/, "A later student note must append instead of replacing earlier notes");
  assert.match(wallTool, /data-wall-hide/, "The teacher must be able to hide an approved note");
  assert.match(storage, /wallRejected: parsed\.wallRejected \?\? \[\]/, "Reload must restore hidden wall notes from the workspace snapshot");
});

test("students do not receive classmates names or pending wall notes", () => {
  assert.match(studentJoin, /data-student-wall="1"/, "The student wall view must stay a student wall");
  assert.doesNotMatch(studentJoin, /approvedWallNotes/, "Students must not render classmates wall notes with names");
  assert.match(wallTool, /approvedNotes: approvedPayload\(approved\)/, "The teacher must publish only approved notes to the live room");
  assert.match(lessonLive, /activity === "wall"/, "LessonLive must not overwrite the moderated wall payload");
  assert.match(liveHttp, /studentRoom/, "Student live responses must use the private student room view");
  assert.doesNotMatch(liveHttp, /studentViewRoom/, "The old student view leaked classmates");
});

test("wall layout keeps note text and moderation usable on a narrow lesson overlay", () => {
  assert.match(css, /\.edu-wall-note-text[\s\S]*overflow-wrap:\s*anywhere/, "Wall note text must wrap instead of clipping");
  assert.match(css, /\.edu-live-play\[data-wall-tool="1"\] > \.edu-wall-stage[\s\S]*order:\s*-1/, "The wall must sit above unrelated setup on a narrow viewport");
  assert.match(css, /\[data-mode="classroom"\] \.edu-live-play\[data-wall-tool="1"\] > aside[\s\S]*max-height:\s*none/, "Moderation controls must not be clipped to a 140px classroom strip");
  assert.match(css, /\.edu-lesson-live \.edu-live-play\[data-wall-tool="1"\] \.edu-wall-stage[\s\S]*min-height:\s*140px/, "A lesson wall must not keep the tall empty stage that forces overlay scroll");
  assert.match(wallTool, /overlay\.scrollTop = 0/, "Opening or moderating the lesson wall must reset overlay scroll so notes stay in the first viewport");
});

test("student room view hides pending note events while the teacher still sees them", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "wall", title: "WALL-MOD" });
  const joined = joinStudent(room.code, "Elev 01");
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const posted = postEvent(room.code, "note", { id: "n1", text: "hemmelig seddel", author: "Elev 01" }, joined.student.id);
  assert.equal(posted.ok, true);
  const teacherView = publicRoom(room);
  assert.equal(teacherView.events.filter((event) => event.type === "note").length, 1);
  const studentView = studentRoom(room, joined.student.id);
  assert.equal(studentView.events.filter((event) => event.type === "note").length, 0);
  assert.equal(studentView.students.every((student) => student.id === joined.student.id), true);
  const other = joinStudent(room.code, "Elev 02");
  assert.equal(other.ok, true);
  if (!other.ok) return;
  const otherView = studentRoom(room, other.student.id);
  assert.equal(otherView.events.filter((event) => event.type === "note").length, 0);
  assert.equal(otherView.students.some((student) => student.id === joined.student.id), false);
  const patched = setPayload(room.code, { activity: "wall", approvedNotes: [{ id: "n1", text: "hemmelig seddel", color: "#fde68a", author: "Elev 01" }], hiddenIds: [] }, room.teacherToken);
  assert.equal(patched.ok, true);
  if (!patched.ok) return;
  assert.equal(Array.isArray(patched.room.payload.approvedNotes), true);
  const studentAfterApprove = studentRoom(room, joined.student.id);
  const notes = studentAfterApprove.payload.approvedNotes;
  assert.equal(Array.isArray(notes), true);
  if (Array.isArray(notes) && notes[0] && typeof notes[0] === "object" && !Array.isArray(notes[0])) {
    assert.equal("author" in notes[0], false);
  }
});
