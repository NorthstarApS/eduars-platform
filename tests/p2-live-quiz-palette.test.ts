import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const quizTool = readFileSync("src/components/tools/QuizTool.tsx", "utf8");
const roomLobby = readFileSync("src/components/classroom/RoomLobby.tsx", "utf8");
const css = readFileSync("src/styles/classroom.css", "utf8");

test("D1: standalone quiz play publishes the current quiz payload to the live room", () => {
  assert.match(
    quizTool,
    /if \(!handle \|\| !play \|\| lesson\) return;/,
    "QuizTool must publish the live quiz payload for standalone play, not only inside a lesson",
  );
  assert.match(
    quizTool,
    /payload: \{ title: play\.title, questions: play\.questions, qIndex, reveal \}/,
    "Standalone publish must send the quiz currently on the teacher stage",
  );
});

test("D1: resuming a quiz room replaces the previous quiz payload before students poll", () => {
  assert.match(roomLobby, /patchLiveRoom/, "RoomLobby must be able to publish a replacement quiz payload");
  assert.match(
    roomLobby,
    /kind !== "quiz"/,
    "Quiz resume must update the live payload to the quiz the teacher just started",
  );
  assert.match(
    roomLobby,
    /payloadRef\.current/,
    "Resume publish must use the quiz currently being started",
  );
});

test("D1: closing a live room does not immediately auto-open a replacement room", () => {
  assert.match(
    roomLobby,
    /closedByUserRef/,
    "RoomLobby must remember an explicit close so autoStart cannot reopen a stale quiz room",
  );
});

test("D2: palette favourite star is not stretched by the dock button minimum size", () => {
  assert.match(css, /\.edu-dock button \{[^}]*min-width:\s*88px/, "precondition: dock buttons keep a wide minimum");
  const starRule = css.match(/\.edu-palette-star\s*\{[^}]+\}/);
  assert.ok(starRule, "palette star rule must exist");
  assert.match(starRule[0], /min-width:\s*(0|([1-3]?\d|4[0-4])px)/, "star min-width must stay a small separate hit target");
  assert.match(starRule[0], /min-height:\s*(0|([1-3]?\d|4[0-4])px)/, "star min-height must stay a small separate hit target");
  assert.match(starRule[0], /padding:\s*0/, "star padding must not inflate the hit target over the add-widget button");
  assert.match(
    css,
    /\.edu-dock button\.edu-palette-star|\.edu-widget-palette button\.edu-palette-star/,
    "star override must beat .edu-dock button",
  );
});
