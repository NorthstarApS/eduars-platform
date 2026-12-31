import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { emptyState, normalizeClassroomState } from "../src/lib/classroom/storage.ts";
import { mergeWorkspaceStates } from "../src/lib/classroom/workspace-conflict.ts";

test("traffic light level is stored in classroom state and restored after normalize", () => {
  const empty = emptyState("da");
  assert.equal(empty.trafficLevel, "quiet");
  const restored = normalizeClassroomState({ ...empty, trafficLevel: "whisper" }, "da");
  assert.equal(restored.trafficLevel, "whisper");
  const fallback = normalizeClassroomState({ ...empty, trafficLevel: "nope" }, "da");
  assert.equal(fallback.trafficLevel, "quiet");
  const quietWins = mergeWorkspaceStates({ ...empty, trafficLevel: "quiet" }, { ...empty, trafficLevel: "whisper" });
  assert.equal(quietWins.trafficLevel, "quiet");
  const tool = readFileSync("src/components/tools/StudioExtras.tsx", "utf8");
  assert.match(tool, /trafficLevel: lv/);
  assert.doesNotMatch(tool, /useState<"quiet" \| "whisper" \| "talk">\("quiet"\)/);
});
