import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { seatingUsesMobileReflow, seatingUsesNarrowPan } from "../src/lib/classroom/seating.ts";

test("Wave 1 mobile residuals: 390 wheel keeps a labelled compact name board", () => {
  const tool = readFileSync(new URL("../src/components/tools/NameWheelTool.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/styles/classroom.css", import.meta.url), "utf8");
  assert.match(tool, /data-wheel-name-board="1"/);
  assert.match(tool, /data-wheel-compact-board="1"/);
  assert.match(tool, /t\.wheel\.namesBoardCompactHint/);
  assert.match(css, /edu-wheel-names-compact-hint/);
  assert.match(css, /repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /width: min\(136px, 36vw, 18vh\)/);
  assert.match(css, /grid-template-columns: minmax\(132px, 40%\) minmax\(0, 1fr\)/);
});

test("Wave 1 mobile residuals: 390 seating stays spatial and keeps Tavle apart from Lærerbord", () => {
  assert.equal(seatingUsesMobileReflow(390), false);
  assert.equal(seatingUsesNarrowPan(390), true);
  const src = readFileSync(new URL("../src/components/tools/SeatingTool.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/styles/classroom.css", import.meta.url), "utf8");
  assert.match(src, /data-seating-spatial="1"/);
  assert.doesNotMatch(src, /mobileReflow \? \[\.\.\.seating\.desks\]/);
  assert.match(css, /data-seating-narrow-pan="1"\] \.edu-seating-board/);
  assert.match(css, /data-seating-narrow-pan="1"\] \.edu-teacher-desk/);
  assert.match(css, /padding-bottom: 88px/);
});

test("Wave 1 mobile residuals: mode switch stays outside the collapsed mobile menu", () => {
  const shell = readFileSync(new URL("../src/components/classroom/ClassroomShell.tsx", import.meta.url), "utf8");
  const modeIdx = shell.indexOf("edu-mode-btn");
  const panelIdx = shell.indexOf('id="edu-top-panel"');
  assert.ok(modeIdx > 0, "edu-mode-btn must exist");
  assert.ok(panelIdx > 0, "edu-top-panel must exist");
  assert.ok(modeIdx < panelIdx, "mode button must stay visible when the mobile menu is closed");
  assert.match(shell, /data-testid="topbar-mode-btn"/);
  const css = readFileSync(new URL("../src/styles/classroom.css", import.meta.url), "utf8");
  assert.match(css, /\[data-mode="classroom"\] \.edu-mode-btn/);
});
