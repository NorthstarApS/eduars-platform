import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  __resetRoomsForTests,
  createRoom,
  getRoom,
  heartbeatStudent,
  joinStudent,
  leaveStudent,
  MAX_ROOM_EVENTS,
  mergeRooms,
  postEvent,
  roomView,
  setPayload,
} from "../src/lib/classroom/rooms.ts";
import { eventHttpRoom, joinHttpRoom, pollHttpRoom } from "../src/server/live-http.server.ts";
import { eventLimit, joinLimit, missingLimit } from "../src/server/live-limits.server.ts";
import { hydrateRoomFromPostgres, persistRoomToPostgres } from "../src/server/live.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { __resetRateLimitForTests } from "../src/server/rate-limit.server.ts";

const quiz = {
  activity: "quiz",
  qIndex: 0,
  questions: [
    { prompt: "2+2", options: ["3", "4"], correct: 1 },
    { prompt: "hemmeligt næste spørgsmål", options: ["a", "b"], correct: 0 },
  ],
};
const enter = (code: string, name: string, id?: string) => {
  const joined = joinStudent(code, name, id);
  assert.ok(joined.ok);
  return joined.student;
};

test.beforeEach(() => {
  __resetRoomsForTests();
  __resetRateLimitForTests();
});
test.after(async () => {
  await getPool().end();
});

test("P2 live privacy: a student sees only their own answers and never the solution", async () => {
  const room = createRoom("lesson", quiz, "teacher");
  const a = enter(room.code, "Asta");
  const b = enter(room.code, "Bo");
  postEvent(room.code, "exit", { text: "Jeg forstod det ikke", author: "Bo" }, b.id);
  postEvent(room.code, "answer", { option: 1, qIndex: 0 }, a.id);

  const student = await pollHttpRoom(room.code, a.id);
  assert.ok(student.ok);
  const seen = JSON.stringify(student.room);
  assert.equal(student.role, "student");
  for (const secret of ["Bo", b.id, "Jeg forstod det ikke", "correct", "hemmeligt"]) assert.equal(seen.includes(secret), false, secret);
  assert.equal(student.room.events.filter((event) => event.type === "answer").length, 1);
  assert.equal((student.room.payload.questions as unknown[]).length, 2, "the student still sees how many questions there are");

  const codeOnly = await pollHttpRoom(room.code);
  assert.ok(codeOnly.ok);
  assert.deepEqual([codeOnly.room.students, codeOnly.room.events], [[], []], "the code alone gives no names or answers");
  const wrong = await pollHttpRoom(room.code, undefined, "teach_gaet");
  assert.ok(wrong.ok && wrong.role === "student");

  const teacher = await pollHttpRoom(room.code, undefined, room.teacherToken);
  assert.ok(teacher.ok);
  assert.equal(teacher.role, "teacher");
  assert.equal(teacher.room.students.length, 2);
  assert.ok(JSON.stringify(teacher.room).includes("Jeg forstod det ikke"));

  for (const answer of [await joinHttpRoom(room.code, "Cille"), await eventHttpRoom(room.code, "word", { text: "hej" }, a.id)]) {
    assert.ok(answer.ok);
    assert.equal(JSON.stringify(answer.room).includes("Jeg forstod det ikke"), false);
  }
});

test("P2 live: two active students with the same first name keep separate answers", () => {
  const room = createRoom("lesson", quiz);
  const first = enter(room.code, "Emma");
  heartbeatStudent(room.code, first.id);
  const second = enter(room.code, "Emma");
  assert.notEqual(second.id, first.id);
  assert.equal(second.name, "Emma (2)");
  heartbeatStudent(room.code, second.id);
  leaveStudent(room.code, second.id);
  assert.equal(enter(room.code, "Emma").id, second.id, "the one who left comes back as herself");
  leaveStudent(room.code, first.id);
  heartbeatStudent(room.code, second.id);
  assert.equal(enter(room.code, "Emma").id, first.id);
  assert.equal(getRoom(room.code)?.students.length, 2);
});

test("P2 live: a student cannot choose an id", () => {
  const room = createRoom("wall", {});
  assert.notEqual(enter(room.code, "Asta", "el_valgt_selv").id, "el_valgt_selv");
});

test("P2 live: typing does not push answers out of the room, and a full lesson fits", () => {
  const room = createRoom("lesson", quiz);
  const students = Array.from({ length: 35 }, (_, i) => enter(room.code, `Elev ${i}`));
  for (const s of students) for (let q = 0; q < 20; q++) postEvent(room.code, "answer", { option: 1, qIndex: q }, s.id);
  for (const s of students) postEvent(room.code, "exit", { text: "svar" }, s.id);
  for (let key = 0; key < 60; key++) for (const s of students) postEvent(room.code, "progress", { pct: key / 60, text: "x" }, s.id);
  const events = getRoom(room.code)!.events;
  assert.equal(events.filter((e) => e.type === "answer").length, 700);
  assert.equal(events.filter((e) => e.type === "exit").length, 35);
  assert.equal(events.filter((e) => e.type === "progress").length, 35);
  for (let i = 0; i < 1000; i++) postEvent(room.code, "word", { text: `ord ${i}` }, students[0].id);
  const full = getRoom(room.code)!.events;
  assert.ok(full.length <= MAX_ROOM_EVENTS);
  assert.equal(full.some((e) => e.type === "join"), false, "notes about joining go before answers");
});

test("P2 live: a snapshot does not undo a disconnect or an answer that is not saved yet", () => {
  const room = createRoom("quiz", quiz);
  const a = enter(room.code, "Asta");
  heartbeatStudent(room.code, a.id);
  postEvent(room.code, "answer", { option: 0, qIndex: 0 }, a.id);
  const old = structuredClone(getRoom(room.code)!);
  for (const s of old.students) { delete s.connected; delete s.presence; }
  leaveStudent(room.code, a.id);
  postEvent(room.code, "answer", { option: 1, qIndex: 0 }, a.id);
  leaveStudent(room.code, a.id);
  mergeRooms([old]);
  const after = getRoom(room.code)!;
  assert.deepEqual(after.events.filter((e) => e.type === "answer").map((e) => e.body.option), [1]);
  assert.equal(after.students[0].presence, true);
});

test("P2 live: when a whole class answers at once, everything is saved in a few saves and survives a restart", async () => {
  const room = createRoom("lesson", quiz, null);
  const students = Array.from({ length: 35 }, (_, i) => enter(room.code, `Elev ${i}`));
  await persistRoomToPostgres(room.code);
  const version = async () => (await query<{ version: number }>("select version from live_sessions where code = $1", [room.code])).rows[0].version;
  const before = await version();
  await Promise.all(students.map((s, i) => { postEvent(room.code, "answer", { option: i % 2, qIndex: 0 }, s.id); return persistRoomToPostgres(room.code); }));
  assert.ok((await version()) - before <= 2, "saves are shared");
  postEvent(room.code, "answer", { option: 1, qIndex: 0 }, students[0].id);
  await persistRoomToPostgres(room.code);
  __resetRoomsForTests();
  await hydrateRoomFromPostgres(room.code);
  const restored = getRoom(room.code)!;
  assert.equal(restored.students.length, 35);
  const answers = restored.events.filter((e) => e.type === "answer");
  assert.equal(answers.length, 35);
  assert.equal(answers.find((e) => e.body.studentId === students[0].id)?.body.option, 1, "the latest answer counts");
});

test("P2 live: a failed save is tried again and loses nothing", async () => {
  const room = createRoom("lesson", quiz, null);
  const a = enter(room.code, "Asta");
  await persistRoomToPostgres(room.code);
  postEvent(room.code, "word", { text: "bevar mig" }, a.id);
  room.kind = null as never; // violates "not null", so the transaction is rolled back
  await assert.rejects(persistRoomToPostgres(room.code));
  room.kind = "lesson";
  await persistRoomToPostgres(room.code);
  const rows = await query("select 1 from live_session_events where session_code = $1 and type = 'word'", [room.code]);
  assert.equal(rows.rowCount, 1);
});

test("P2 live limits: 25 classes behind one IP may join, guessing codes is stopped, and valid codes still work", () => {
  for (let c = 0; c < 25; c++) for (let s = 0; s < 35; s++) assert.equal(joinLimit("direct", `RUM${c}`), null);
  for (let i = 0; i < 20; i++) assert.equal(missingLimit("join", "direct"), null);
  assert.ok(missingLimit("join", "direct"));
  assert.equal(joinLimit("direct", "RUM1"), null);
  assert.equal(eventLimit("direct", "RUM1"), null);
  for (let i = 0; i < 84; i++) joinLimit("direct", "RUM1");
  assert.ok(joinLimit("direct", "RUM1"), "one room has a ceiling");
  assert.equal(joinLimit("direct", "RUM2"), null);
});

test("P2 live limits: the server functions use the same limits and buckets as the REST routes", () => {
  const api = readFileSync("src/lib/classroom/room-api.ts", "utf8");
  const part = (name: string) => api.slice(api.indexOf(`export const ${name} `), api.indexOf("\nexport const ", api.indexOf(`export const ${name} `) + 10));
  for (const name of ["joinLiveRoom", "joinManyLiveRoom"]) assert.match(part(name), /limited\("join", data\.code\)[\s\S]*unknownCode\("join"\)/, name);
  assert.match(part("postLiveEvent"), /limited\("event", data\.code\)[\s\S]*unknownCode\("event"\)/);
  for (const name of ["joinManyLiveRoom", "simulateLiveAnswers"]) assert.match(part(name), /verifyTeacherToken\(room, data\.teacherToken\)/, name);
  for (const file of ["join", "event"]) assert.match(readFileSync(`src/routes/api/live/${file}.ts`, "utf8"), new RegExp(`${file}Limit\\(ip, code\\)`));
});

test("P2 live privacy: a changed payload never opens the teacher view for a student token", () => {
  const room = createRoom("quiz", quiz);
  setPayload(room.code, { ...quiz, teacherToken: "teach_x" }, room.teacherToken);
  assert.equal(roomView(room, { teacherToken: "teach_x" }).role, "student");
});
