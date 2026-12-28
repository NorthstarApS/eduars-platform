import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fingerprintGroups, planHasNames, savedStationPlanToRestore } from "../src/lib/classroom/stations.ts";
import type { StationPlan } from "../src/lib/classroom/storage.ts";
import { formatConflictTime, getConflictCopy, UI_LANG_LOCALES } from "../src/components/classroom/WorkspaceConflictDialog.tsx";
import type { UiLang } from "../src/lib/classroom/themes.ts";

const noTeamsPlan: StationPlan = {
  count: 4,
  teamIds: [[], [], [], []],
  teamNames: [[], [], [], []],
  stationNames: ["QA-Station-Nord", "Skrivning", "Matematik", "Leg"],
  source: "manual",
  savedId: null,
  fingerprint: fingerprintGroups([]),
};

test("RC1 QA #4: saved station plan without team names is restored when the class has no groups", () => {
  assert.equal(planHasNames(noTeamsPlan), false, "precondition: plan has no team names");
  const restored = savedStationPlanToRestore(noTeamsPlan, [], fingerprintGroups([]));
  assert.equal(restored, noTeamsPlan);
  assert.equal(restored?.stationNames[0], "QA-Station-Nord");
});

test("RC1 QA #4: saved plan with team names is still restored when groups are unchanged", () => {
  const groups = [["s1", "s2"], ["s3"]];
  const plan: StationPlan = { ...noTeamsPlan, teamIds: groups, teamNames: [["Alma", "Birk"], ["Clara"]], fingerprint: fingerprintGroups(groups) };
  assert.equal(savedStationPlanToRestore(plan, groups, fingerprintGroups(groups)), plan);
});

test("RC1 QA #4: changed class groups still take precedence over a stale saved plan", () => {
  const groups = [["s1"], ["s2"]];
  const plan: StationPlan = { ...noTeamsPlan, fingerprint: fingerprintGroups([]) };
  assert.equal(savedStationPlanToRestore(plan, groups, fingerprintGroups(groups)), null);
});

test("RC1 QA #4: no saved plan means nothing to restore", () => {
  assert.equal(savedStationPlanToRestore(undefined, [], fingerprintGroups([])), null);
});

test("RC1 QA #4: TimerStudio hydrates via savedStationPlanToRestore and no longer gates on planHasNames", () => {
  const src = readFileSync("src/components/tools/TimerStudio.tsx", "utf8");
  assert.match(src, /savedStationPlanToRestore\(savedPlan, classGroups, groupKey\)/);
  assert.doesNotMatch(src, /planHasNames\(/);
});

const LANGS: UiLang[] = ["da", "en", "de", "sv", "nb"];

test("RC1 QA #5: conflict dialog and recovery banner have copy for da, en, de, sv and nb", () => {
  const en = getConflictCopy("en");
  const keys = Object.keys(en) as (keyof typeof en)[];
  for (const lang of LANGS) {
    const copy = getConflictCopy(lang);
    for (const key of keys) assert.ok(copy[key] && copy[key].trim().length > 0, lang + "." + key);
  }
  for (const lang of ["de", "sv", "nb"] as UiLang[]) {
    const copy = getConflictCopy(lang);
    assert.notEqual(copy.title, en.title, lang + " title must not fall back to English");
    assert.notEqual(copy.discardedBanner, en.discardedBanner, lang + " banner must not fall back to English");
    assert.notEqual(copy.keepLocal, en.keepLocal, lang + " keepLocal must not fall back to English");
  }
  assert.match(getConflictCopy("de").title, /Speicherkonflikt/);
  assert.match(getConflictCopy("sv").title, /Sparkonflikt/);
  assert.match(getConflictCopy("nb").title, /Lagringskonflikt/);
});

test("RC1 QA #5: recovery banner time uses the app locale (da-DK, en-GB, de-DE, sv-SE, nb-NO)", () => {
  assert.deepEqual(UI_LANG_LOCALES, { da: "da-DK", en: "en-GB", de: "de-DE", sv: "sv-SE", nb: "nb-NO" });
  const ts = new Date(2026, 11, 28, 21, 49, 42).getTime();
  for (const lang of LANGS) {
    const expected = new Date(ts).toLocaleTimeString(UI_LANG_LOCALES[lang]);
    assert.equal(formatConflictTime(ts, lang), expected, lang);
    assert.doesNotMatch(formatConflictTime(ts, lang), /\b(AM|PM)\b/i, lang + " should use 24-hour time");
  }
  assert.match(formatConflictTime(ts, "da"), /^21[.:]49[.:]42$/);
  const src = readFileSync("src/components/classroom/WorkspaceConflictDialog.tsx", "utf8");
  assert.doesNotMatch(src, /toLocaleTimeString\(\)/);
});
