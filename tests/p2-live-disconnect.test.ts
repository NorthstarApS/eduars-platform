import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { messages } from "../src/lib/classroom/i18n.ts";
import { studentCountText } from "../src/lib/classroom/status-texts.ts";
import {
  PRESENCE_TIMEOUT_MS,
  __resetRoomsForTests,
  createRoom,
  getRoom,
  heartbeatStudent,
  joinStudent,
  leaveStudent,
  postEvent,
  publicRoom,
} from "../src/lib/classroom/rooms.ts";

const studentJoin = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
const lessonLive = readFileSync("src/components/classroom/LessonLive.tsx", "utf8");
const pollRoute = readFileSync("src/routes/api/live/poll.ts", "utf8");
const leaveRoute = readFileSync("src/routes/api/live/leave.ts", "utf8");
const liveHttp = readFileSync("src/server/live-http.server.ts", "utf8");
const roomApi = readFileSync("src/lib/classroom/room-api.ts", "utf8");

function connectedCount(code: string) {
  const room = getRoom(code);
  assert.ok(room);
  return publicRoom(room).students.filter((student) => student.connected !== false).length;
}

test("student UI heartbeats, leaves on pagehide, and exposes a visible leave control", () => {
  assert.match(studentJoin, /studentId: me\.id/, "Student poll must heartbeat with the joined student id");
  assert.match(studentJoin, /pagehide/, "Student UI must send leave on pagehide");
  assert.match(studentJoin, /sendBeacon\("\/api\/live\/leave"/, "pagehide leave must use sendBeacon so a closing tab can still reach the server");
  assert.match(studentJoin, /beforeunload/, "Student UI must also leave on beforeunload");
  assert.match(studentJoin, /offline/, "Student UI must react to browser offline");
  assert.match(studentJoin, /t\.student\.leave/, "Student UI must show a visible leave control");
  assert.match(studentJoin, /leaveLiveRoom/, "Visible leave must call the leave API");
  assert.match(lessonLive, /studentCountText\([^)]*, true\)/, "Teacher lesson bar must name disconnected students");
  const list = [{ name: "Elev 01", connected: false }, { name: "Elev 02", connected: true }];
  assert.equal(studentCountText(list, messages("da").live, "da", true), "Elever i rummet (2 · 1 forbundet · Elev 01 afbrudt)");
  assert.match(pollRoute, /studentId/, "HTTP poll must accept a student heartbeat id");
  assert.match(leaveRoute, /studentId/, "Leave route must still require a student id");
  assert.match(liveHttp, /heartbeatStudent/, "HTTP poll must record student presence");
  assert.match(roomApi, /heartbeatStudent/, "Student poll server function must record presence");
});

test("a heartbeating student times out after connection loss and reconnects with the same id", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "cloud", title: "QA-DISCONNECT" });
  const ids: string[] = [];
  for (let i = 1; i <= 35; i++) {
    const joined = joinStudent(room.code, `Elev ${String(i).padStart(2, "0")}`);
    assert.equal(joined.ok, true);
    if (!joined.ok) return;
    ids.push(joined.student.id);
  }
  const beat = heartbeatStudent(room.code, ids[0]!);
  assert.equal(beat.ok, true);
  assert.equal(connectedCount(room.code), 35);

  const live = getRoom(room.code);
  assert.ok(live);
  const student = live.students.find((item) => item.id === ids[0]);
  assert.ok(student);
  student.lastSeenAt = Date.now() - PRESENCE_TIMEOUT_MS - 25;

  const afterTimeout = publicRoom(getRoom(room.code)!);
  assert.equal(afterTimeout.students.length, 35);
  assert.equal(afterTimeout.students.filter((item) => item.connected !== false).length, 34);
  assert.equal(afterTimeout.students.find((item) => item.id === ids[0])?.connected, false);
  assert.equal(afterTimeout.students.find((item) => item.id === ids[1])?.connected, true);

  const restored = heartbeatStudent(room.code, ids[0]!);
  assert.equal(restored.ok, true);
  if (!restored.ok) return;
  assert.equal(restored.student.id, ids[0]);
  const afterBeat = publicRoom(getRoom(room.code)!);
  assert.equal(afterBeat.students.length, 35);
  assert.equal(afterBeat.students.filter((item) => item.connected !== false).length, 35);
});

test("HTTP students that never heartbeat stay connected past the presence timeout", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "quiz", title: "QA-HTTP-PRESENCE" });
  const joined = joinStudent(room.code, "Elev 05");
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const live = getRoom(room.code);
  assert.ok(live);
  live.students[0]!.lastSeenAt = Date.now() - PRESENCE_TIMEOUT_MS - 25;
  live.students[0]!.joinedAt = Date.now() - PRESENCE_TIMEOUT_MS - 25;
  assert.equal(connectedCount(room.code), 1);
  const answered = postEvent(room.code, "answer", { option: 1, qIndex: 0 }, joined.student.id);
  assert.equal(answered.ok, true);
  assert.equal(connectedCount(room.code), 1);
});

test("explicit leave and page-close leave keep the student in the room as disconnected", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "wait" });
  const joined = joinStudent(room.code, "Elev 01");
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  heartbeatStudent(room.code, joined.student.id);
  const left = leaveStudent(room.code, joined.student.id);
  assert.equal(left.ok, true);
  const afterLeave = publicRoom(getRoom(room.code)!);
  assert.equal(afterLeave.students.length, 1);
  assert.equal(afterLeave.students[0]?.connected, false);

  const rejoined = joinStudent(room.code, "Elev 01", joined.student.id);
  assert.equal(rejoined.ok, true);
  if (!rejoined.ok) return;
  assert.equal(rejoined.student.id, joined.student.id);
  assert.equal(publicRoom(getRoom(room.code)!).students.length, 1);
  assert.equal(connectedCount(room.code), 1);

  const byName = joinStudent(room.code, "Elev 01");
  assert.equal(byName.ok, true);
  if (!byName.ok) return;
  assert.equal(byName.student.id, joined.student.id);
  assert.equal(publicRoom(getRoom(room.code)!).students.length, 1);
});

test("incomplete leave or heartbeat payloads fail without changing presence", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "quiz" });
  const joined = joinStudent(room.code, "Elev 01");
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  heartbeatStudent(room.code, joined.student.id);
  const before = publicRoom(getRoom(room.code)!);

  const emptyLeave = leaveStudent(room.code, "");
  assert.equal(emptyLeave.ok, false);
  if (emptyLeave.ok) return;
  assert.equal(emptyLeave.error, "not-joined");

  const emptyBeat = heartbeatStudent(room.code, "");
  assert.equal(emptyBeat.ok, false);
  if (emptyBeat.ok) return;
  assert.equal(emptyBeat.error, "not-joined");

  const unknown = heartbeatStudent(room.code, "el_missing");
  assert.equal(unknown.ok, false);

  const invalid = postEvent(room.code, "answer", {}, joined.student.id);
  assert.equal(invalid.ok, false);
  if (invalid.ok) return;
  assert.equal(invalid.error, "invalid-event");

  const after = publicRoom(getRoom(room.code)!);
  assert.equal(after.students[0]?.connected, true);
  assert.equal(after.events.filter((event) => event.type === "answer").length, 0);
  assert.equal(after.students.length, before.students.length);
});

test("reconnect after timeout restores activity for the same student without a duplicate", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "cloud", prompt: "Skriv ét ord" });
  const joined = joinStudent(room.code, "Elev 01");
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  heartbeatStudent(room.code, joined.student.id);
  const worded = postEvent(room.code, "word", { text: "sammen" }, joined.student.id);
  assert.equal(worded.ok, true);

  const live = getRoom(room.code);
  assert.ok(live);
  live.students[0]!.lastSeenAt = Date.now() - PRESENCE_TIMEOUT_MS - 25;
  assert.equal(publicRoom(getRoom(room.code)!).students[0]?.connected, false);

  const rejoined = joinStudent(room.code, "Elev 01");
  assert.equal(rejoined.ok, true);
  if (!rejoined.ok) return;
  assert.equal(rejoined.student.id, joined.student.id);
  const after = publicRoom(getRoom(room.code)!);
  assert.equal(after.students.length, 1);
  assert.equal(after.students[0]?.connected, true);
  assert.equal(after.events.filter((event) => event.type === "word" && event.body.studentId === joined.student.id).length, 1);
  assert.equal(after.payload.activity, "cloud");
});
