import assert from "node:assert/strict";
import test from "node:test";
import { i18nCoverage, messages, translationComplete } from "../src/lib/classroom/i18n.ts";

test("P1.4: verified English pack has no unintended Danish fallbacks in brain, seating, books, video, wheel, live or exit", () => {
  const en = messages("en");
  assert.equal(translationComplete("da"), true);
  assert.equal(translationComplete("en"), true);
  assert.equal(en.brain.spin, "Spin");
  assert.equal(en.seating.addDesk, "Add desk");
  assert.equal(en.books.goal, "Class reading goal");
  assert.equal(en.video.choose, "Choose video");
  assert.equal(en.wheel.spin, "Spin");
  assert.equal(en.live.joinThirtyFive, "Join 35 students");
  assert.equal(en.exit.defaultPrompt, "What are you taking away from today's lesson?");

  const cov = i18nCoverage("en");
  assert.ok(cov.fallback <= 25, `expected <= 25 shared brand/cognate fallbacks in en, got ${cov.fallback}`);
});

test("P1.4: unverified de/sv/nb packs remain honestly marked incomplete until editorial QA", () => {
  assert.equal(translationComplete("de"), false);
  assert.equal(translationComplete("sv"), false);
  assert.equal(translationComplete("nb"), false);
});
