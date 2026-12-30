import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { finishedRaces, latestOnly, newWallNotes, rejectedNote, resumedStart } from "../src/lib/classroom/live-results.ts";
import { stationTimingToRestore } from "../src/lib/classroom/stations.ts";
import { wpm } from "../src/lib/classroom/typing.ts";
import { createRoom, joinStudent, postEvent, publicRoom, type RoomEvent } from "../src/lib/classroom/rooms.ts";

const note = (id: string, text: string): RoomEvent => ({ at: 1, type: "note", body: { id, text, author: "Asta", studentId: "el_1" } });

test("P2 wall: approved, rejected and removed notes do not come back after a reload", () => {
  const events = [note("n1", "God"), note("n2", "Dårlig"), note("n3", "Ny")];
  const first = newWallNotes(events, [], "#fff");
  assert.deepEqual(first.map((n) => n.id), ["n1", "n2", "n3"]);
  const gone = rejectedNote(first[1]);
  assert.deepEqual([gone.text, gone.author, gone.status], ["", "", "rejected"], "a rejected note keeps neither text nor name");
  assert.deepEqual(newWallNotes(events, [first[0].id, gone.id], "#fff").map((n) => n.id), ["n3"]);
});

test("P2 typing race: finished students are saved once", () => {
  const room = {
    students: [{ id: "a", name: "Asta", joinedAt: 1 }, { id: "b", name: "Bo", joinedAt: 1 }],
    events: [
      { at: 1, type: "progress", body: { studentId: "a", pct: 1, wpm: 31.5, acc: 0.98, done: true } },
      { at: 2, type: "progress", body: { studentId: "b", pct: 0.4, wpm: 20, acc: 1, done: false } },
    ],
  };
  const saved = finishedRaces(room, []);
  assert.deepEqual(saved, [{ name: "Asta", wpm: 31.5, acc: 0.98 }]);
  assert.deepEqual(finishedRaces(room, saved), []);
});

test("P2 typing race: a reload does not give a better speed", () => {
  const start = resumedStart(100, 25, 1_000_000)!;
  assert.ok(Math.abs(wpm(100, 1_000_000 - start) - 25) < 0.001);
  assert.equal(resumedStart(0, 0, 1), null);
});

test("P2 typing race: the newest text always arrives last, with few calls and after an error", async () => {
  const sent: number[] = [];
  const release: Array<() => void> = [];
  const push = latestOnly((value: number) => {
    sent.push(value);
    return new Promise<void>((resolve, reject) => release.push(value === 1 ? () => reject(new Error("net")) : resolve));
  });
  for (const value of [1, 2, 3, 4]) push(value);
  assert.deepEqual(sent, [1]);
  release[0]();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(sent, [1, 4]);
});

test("P2 student: nothing is cleared before it has arrived", () => {
  const source = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
  assert.equal(source.match(/postLiveEvent\(/g)?.length, 2, "all sending goes through send() or sendProgress()");
  assert.match(source, /if \(ok\) onSent\?\.\(\);/);
  for (const field of ["Word", "ExitText", "Note"]) assert.match(source, new RegExp(`\\(\\) => (\\{[^}]*)?set${field}\\(""\\)`), field);
  assert.equal(source.match(/maxLength=\{/g)?.length, 3, "the server refuses more than 500 characters");
});

test("P2 stations: times are kept, and a rotation continues after a reload but not the next day", () => {
  const run = { stationSec: 420, transitionSec: 30, startedAt: 1_000, pausedMs: 5, pauseMark: null, extraMs: 60_000 };
  assert.deepEqual(stationTimingToRestore(run, 60_000), run);
  assert.deepEqual(stationTimingToRestore(run, 24 * 60 * 60_000), { stationSec: 420, transitionSec: 30, startedAt: null, pausedMs: 0, pauseMark: null, extraMs: 0 });
  assert.equal(stationTimingToRestore(undefined, 1), null);
  assert.equal(stationTimingToRestore({ ...run, stationSec: Number.NaN }, 60_000)?.stationSec, 10);
});

test("P2 student: sending again after a lost reply never delivers the text twice", () => {
  const room = createRoom("exit", { activity: "exit" });
  const ids = ["Asta", "Bo"].map((name) => {
    const joined = joinStudent(room.code, name);
    assert.ok(joined.ok);
    return joined.student.id;
  });
  for (const type of ["exit", "word", "note"]) {
    const send = (student: string, id: string, text = "Brøker") => assert.ok(postEvent(room.code, type, { id, text }, student).ok);
    send(ids[0], "s1");
    const first = publicRoom(room).events.find((event) => event.type === type)?.at;
    send(ids[0], "s1");
    const saved = () => publicRoom(room).events.filter((event) => event.type === type);
    assert.deepEqual(saved().map((event) => event.at), [first], `${type}: the first one stands`);
    send(ids[0], "s2");
    send(ids[1], "s1");
    assert.equal(saved().length, 3, `${type}: a new text, and another student's, still count`);
  }
});
