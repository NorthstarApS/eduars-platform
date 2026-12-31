import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("an unstarted countdown duration is restored as the teacher draft", () => {
  const src = readFileSync("src/components/tools/TimerStudio.tsx", "utf8");
  assert.match(src, /function draftFromRemain/);
  assert.match(src, /savedDraftMs = saved && !saved.running \? saved.remainMs : 5 \* 60 \* 1000/);
  assert.match(src, /persistCountdown\(\{ endsAt: null, remainMs: nextRemain, running: false \}\)/);
  assert.doesNotMatch(src, /if \(!running\) setRemainHeld\(Math\.max\(0, \(next \* 60 \+ sec\) \* 1000\)\)/);
});
