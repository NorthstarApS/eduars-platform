import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("Wave 1 wheel after-draw: 390 keeps a result flag and compact board rules", () => {
  const tool = readFileSync(new URL("../src/components/tools/NameWheelTool.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/styles/classroom.css", import.meta.url), "utf8");
  assert.match(tool, /data-wheel-has-result=\{current \? "1" : "0"\}/);
  assert.match(tool, /data-wheel-name-board="1"/);
  assert.match(tool, /data-wheel-compact-board="1"/);
  assert.match(css, /edu-wheel-page\[data-wheel-has-result="1"\]/);
  assert.match(css, /After a 390 draw the result panel grows/);
  assert.match(css, /font-size: 0\.88rem/);
  assert.match(css, /li\[data-selected="true"\] \{\s*font-size: 0\.98rem;/);
  assert.match(css, /white-space: nowrap/);
  assert.doesNotMatch(css, /data-wheel-has-result="1"[\s\S]{0,400}display:\s*none/);
});

test("Wave 1 wheel after-draw: 390 name chips stay at least 14px and untruncated", () => {
  const css = readFileSync(new URL("../src/styles/classroom.css", import.meta.url), "utf8");
  const afterDraw = css.slice(css.indexOf('edu-wheel-page[data-wheel-has-result="1"]'));
  assert.match(afterDraw, /font-size: 0\.88rem/);
  assert.match(afterDraw, /font-size: 0\.98rem/);
  assert.doesNotMatch(afterDraw, /font-size: 0\.8[0-7]rem/);
  assert.doesNotMatch(afterDraw, /text-overflow:\s*ellipsis/);
  assert.doesNotMatch(afterDraw, /overflow:\s*hidden/);
});
