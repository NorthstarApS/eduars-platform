import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const shell = readFileSync("src/components/classroom/ClassroomShell.tsx", "utf8");

test("P2 privacy: the account is not rendered in classroom mode, whatever the stylesheets say", () => {
  assert.match(shell, /state\.mode === "classroom" \? null : \(\s*<Link\s+to=\{localePath\(locale, "\/konto\/"\)\}/);
  // One rendering each for the visible label, the title and the aria-label, all inside that branch.
  const start = shell.indexOf('state.mode === "classroom" ? null : (');
  const branch = shell.slice(start, shell.indexOf("</Link>", start));
  assert.equal(branch.split("userEmail").length, shell.split("userEmail ??").length);
});

test("P2 privacy: the way out of classroom mode does not sit in the menu that is hidden on small screens", () => {
  const panelEnd = shell.indexOf("Outside the menu, which is closed and hidden");
  assert.ok(panelEnd > shell.indexOf('id="edu-top-panel"'));
  assert.match(shell.slice(panelEnd), /state\.mode === "classroom" \? \(\s*<>\s*\{fullscreenButton\}\s*\{modeButton\}/);
});

test("P2 layout: long answers wrap on the student's phone", () => {
  const join = readFileSync("src/components/classroom/StudentJoin.tsx", "utf8");
  assert.match(join, /overflowWrap: "anywhere"/);
  assert.doesNotMatch(join, /gridTemplateColumns: "1fr 1fr"/);
});
