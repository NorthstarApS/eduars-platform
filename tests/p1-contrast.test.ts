import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

function relLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(clean.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = Math.max(relLuminance(fg), relLuminance(bg));
  const l2 = Math.min(relLuminance(fg), relLuminance(bg));
  return (l1 + 0.05) / (l2 + 0.05);
}

test("P1.2: primary CTA colors meet WCAG AA contrast (>= 4.5:1)", () => {
  assert.ok(contrastRatio("#ffffff", "#6945d6") >= 4.5, "white on --edu-purple must meet WCAG AA");
  assert.ok(contrastRatio("#ffffff", "#392475") >= 7.0, "white on --edu-purple-deep must meet WCAG AAA");
  assert.ok(contrastRatio("#ffffff", "#5546d9") >= 4.5, "white on --numio must meet WCAG AA");
});

test("P1.2: styles.css link color rule does not cascade onto .edu-btn/.btn and classroom.css locks primary CTA link contrast", () => {
  const styles = readFileSync("src/styles.css", "utf8");
  assert.equal(/^as*{s*color:/m.test(styles), false, "bare global a { color: ... } must not override button links");
  assert.equal(styles.includes("a:not(.btn):not(.edu-btn):not(.edu-pill)"), true);

  const classroom = readFileSync("src/styles/classroom.css", "utf8");
  assert.equal(classroom.includes(".edu-app a.edu-btn-primary"), true);
  assert.equal(classroom.includes("color: #ffffff;"), true);
});
