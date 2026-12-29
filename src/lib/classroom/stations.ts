import type { ClassRecord, ClassroomState, SavedGroupComposition, StationPlan, StationTiming } from "./storage";

export function fingerprintGroups(groups: string[][]): string {
  return JSON.stringify(groups.map((group) => group.slice()));
}

export function namedTeams(cls: ClassRecord, groups: string[][]): string[][] {
  return groups.map((group) => group.map((id) => cls.students.find((student) => student.id === id)?.name ?? "").filter(Boolean));
}

export function latestSavedComposition(state: ClassroomState, classId: string): SavedGroupComposition | null {
  const saved = state.groupSettings?.[classId]?.saved ?? [];
  return saved[0] ?? null;
}

export function groupsForStations(state: ClassroomState, classId: string): {
  groups: string[][];
  source: "groups" | "saved";
  savedId: string | null;
} {
  const live = state.groups?.[classId] ?? [];
  if (live.some((group) => group.length)) {
    return { groups: live, source: "groups", savedId: null };
  }
  const saved = latestSavedComposition(state, classId);
  if (saved?.groups?.some((group) => group.length)) {
    return { groups: saved.groups, source: "saved", savedId: saved.id };
  }
  return { groups: [], source: "groups", savedId: null };
}

export function stationPlanFromGroups(
  cls: ClassRecord,
  groups: string[][],
  source: StationPlan["source"],
  savedId: string | null = null,
  stationNames: string[] = [],
): StationPlan {
  const named = namedTeams(cls, groups);
  const count = Math.min(8, Math.max(1, named.length || 4));
  const teamIds = Array.from({ length: count }, (_, i) => groups[i] ?? []);
  const teamNames = Array.from({ length: count }, (_, i) => named[i] ?? []);
  return {
    count,
    teamIds,
    teamNames,
    stationNames,
    source,
    savedId,
    fingerprint: fingerprintGroups(groups),
  };
}

/**
 * A saved station plan is restored whenever it exists and the class groups have not
 * changed since it was saved — also when the plan has no team names (e.g. a class
 * without groups where the teacher only renamed stations). Returns the plan to apply,
 * or null when the UI should fall back to the current class groups.
 */
export function savedStationPlanToRestore(
  plan: StationPlan | undefined,
  classGroups: string[][],
  groupKey: string,
): StationPlan | null {
  if (!plan) return null;
  const groupsChanged = Boolean(classGroups.length) && plan.fingerprint !== groupKey;
  return groupsChanged ? null : plan;
}

export function planHasNames(plan: StationPlan | undefined): boolean {
  return Boolean(plan?.teamNames?.some((team) => team.length) || plan?.teamIds?.some((team) => team.length));
}

const RUN_MAX_AGE_MS = 12 * 60 * 60_000;

/** Times are always kept. A rotation is only picked up again the same school day. */
export function stationTimingToRestore(timing: StationTiming | undefined, now: number): StationTiming | null {
  if (!timing) return null;
  const seconds = (value: number, fallback: number) => (Number.isFinite(value) && value >= 0 ? value : fallback);
  const times = { stationSec: seconds(timing.stationSec, 10), transitionSec: seconds(timing.transitionSec, 5) };
  const fresh = typeof timing.startedAt === "number" && now - timing.startedAt < RUN_MAX_AGE_MS;
  return fresh ? { ...timing, ...times } : { ...times, startedAt: null, pausedMs: 0, pauseMark: null, extraMs: 0 };
}
