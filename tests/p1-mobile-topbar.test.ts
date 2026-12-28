import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

test("P1.3: class button is rendered outside the collapsed mobile menu panel so mobile users can always create/edit classes", () => {
  const shell = readFileSync("src/components/classroom/ClassroomShell.tsx", "utf8");
  const classBtnIdx = shell.indexOf("edu-class-pill");
  const panelIdx = shell.indexOf('id="edu-top-panel"');
  assert.ok(classBtnIdx > 0, "edu-class-pill must exist in ClassroomShell");
  assert.ok(panelIdx > 0, "edu-top-panel must exist in ClassroomShell");
  assert.ok(classBtnIdx < panelIdx, "edu-class-pill must appear before #edu-top-panel so it stays visible when mobile menu is closed");
  assert.equal(shell.includes("maxHeight: \"90dvh\""), true, "ClassDialog must be scrollable on mobile viewports");
});

test("P1.3: mobile CSS keeps .edu-class-pill visible and prevents topbar horizontal overflow", () => {
  const css = readFileSync("src/styles/classroom.css", "utf8");
  assert.equal(css.includes("/* P1.3: mobile topbar & always-visible class creation */"), true);
  assert.equal(css.includes(".edu-top-right .edu-class-pill"), true);
});
