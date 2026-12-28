import type { ClassRecord, ClassroomState, SavedGroupComposition, StationPlan } from "./storage";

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

export function planHasNames(plan: StationPlan | undefined): boolean {
  return Boolean(plan?.teamNames?.some((team) => team.length) || plan?.teamIds?.some((team) => team.length));
}
