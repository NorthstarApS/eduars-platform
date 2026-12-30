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
import { emptyState, normalizeClassCloud, normalizeClassroomState, normalizeCloudWord } from "../src/lib/classroom/storage.ts";

const extras = readFileSync("src/components/tools/StudioExtras.tsx", "utf8");
const lobby = readFileSync("src/components/classroom/RoomLobby.tsx", "utf8");
const studentJoin = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
const lessonLive = readFileSync("src/components/classroom/LessonLive.tsx", "utf8");
const storage = readFileSync("src/lib/classroom/storage.ts", "utf8");
const css = readFileSync("src/styles/classroom.css", "utf8");

test("lesson word cloud stays on the lesson room and restores a saved classroom cloud", () => {
  assert.match(extras, /if \(lesson\) return;/, "WordCloudTool must not resume a standalone cloud room during a lesson");
  assert.match(extras, /data-cloud-tool="1"/);
  assert.match(extras, /classCloud/);
  assert.match(extras, /lesson\?\.handle \?\? standalone/, "Lesson cloud must publish onto the lesson handle");
  assert.match(extras, /activity: "cloud"/);
  assert.match(lobby, /if \(kind === "lesson"\) return;/, "Lesson lobby must not replace a published cloud payload");
  assert.match(studentJoin, /data-student-cloud="1"/);
  assert.match(lessonLive, /activity === "cloud"/, "LessonLive must not overwrite the cloud prompt payload");
  assert.match(storage, /classCloud: normalizeClassCloud\(parsed\.classCloud\)/, "Reload must restore the saved cloud from the workspace snapshot");
});

test("normalizeClassCloud keeps submissions, hidden labels and removed labels", () => {
  const cloud = normalizeClassCloud({
    prompt: "Hvilket ord beskriver timen?",
    words: [
      { id: "el-1:1:lytte", studentId: "el-1", text: "Lytte", at: 1 },
      { id: "el-1:1:lytte", studentId: "el-1", text: "Lytte", at: 1 },
      { id: "el-2:2:sammen", studentId: "el-2", text: "sammen", at: 2 },
      { id: "", studentId: "el-3", text: "pause", at: 3 },
    ],
    hidden: ["Pause", "pause"],
    removed: ["Sammen"],
  });
  assert.ok(cloud);
  assert.equal(cloud?.prompt, "Hvilket ord beskriver timen?");
  assert.equal(cloud?.words.length, 2);
  assert.deepEqual(cloud?.hidden, ["pause"]);
  assert.deepEqual(cloud?.removed, ["sammen"]);
  const state = normalizeClassroomState({ ...emptyState("da"), classCloud: cloud }, "da");
  assert.equal(state.classCloud?.words.length, 2);
  assert.equal(normalizeCloudWord("  Lytte "), "lytte");
});

test("duplicate student words stay as separate submissions so the cloud can increase weight", () => {
  __resetRoomsForTests();
  const room = createRoom("lesson", { activity: "cloud", prompt: "Hvilket ord?" });
  const first = joinStudent(room.code, "Elev 01");
  const second = joinStudent(room.code, "Elev 02");
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  if (!first.ok || !second.ok) return;
  assert.equal(postEvent(room.code, "word", { text: "lytte" }, first.student.id).ok, true);
  assert.equal(postEvent(room.code, "word", { text: "Lytte" }, second.student.id).ok, true);
  assert.equal(postEvent(room.code, "word", { text: "pause" }, first.student.id).ok, true);
  const words = publicRoom(room).events.filter((event) => event.type === "word");
  assert.equal(words.length, 3);
  const bag = new Map<string, number>();
  for (const event of words) {
    const label = normalizeCloudWord(event.body.text);
    bag.set(label, (bag.get(label) ?? 0) + 1);
  }
  assert.equal(bag.get("lytte"), 2);
  assert.equal(bag.get("pause"), 1);
});

test("teacher can hide or remove a cloud word and the lesson overlay keeps Luk værktøj reachable", () => {
  assert.match(extras, /data-cloud-hide=\{word\}/, "The teacher must be able to hide a cloud word");
  assert.match(extras, /data-cloud-remove=\{word\}/, "The teacher must be able to remove a cloud word");
  assert.match(extras, /removed\.has\(normalizeCloudWord\(word\.text\)\)/, "A removed word must not be re-ingested from live events");
  assert.match(css, /\.edu-lesson-live\[data-lesson-activity="cloud"\] \.edu-lesson-bar \{[\s\S]*top:\s*0/, "The 390 lesson cloud bar must stick to the lesson-live top");
  assert.match(css, /\.edu-lesson-live\[data-lesson-activity="cloud"\] \.edu-board-wrap:has\(\.edu-board-overlay\) \{[\s\S]*min-height:\s*0/);
  assert.match(css, /textarea\[data-cloud-prompt-input="1"\][\s\S]*white-space:\s*pre-wrap/, "The cloud prompt must wrap instead of clipping");
  assert.match(css, /\.edu-cloud-word strong \{[\s\S]*overflow-wrap:\s*anywhere/, "Cloud words must wrap instead of clipping");
});
