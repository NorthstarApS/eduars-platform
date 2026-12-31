import { normalizeClassroomState, type ClassroomState } from "./storage";

export type ConflictCountSnapshot = {
  classes: number;
  students: number;
  boards: number;
  lessons: number;
  quizzes: number;
  normalPages: number;
  stationPlans: number;
};

export type WorkspaceConflictSummary = {
  local: ConflictCountSnapshot;
  server: ConflictCountSnapshot;
};

export type WorkspaceConflict = {
  localState: ClassroomState;
  serverState: ClassroomState;
  localRevision: number;
  serverRevision: number;
  detectedAt: number;
  ownerKey: string;
  summary: WorkspaceConflictSummary;
};

export type DiscardedLocalBackup = {
  state: ClassroomState;
  savedAt: number;
  replacedByRevision: number;
  ownerKey: string;
};

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const CONFLICT_KEY_PREFIX = "eduars.workspace.conflict-backup.v1:";
const DISCARDED_KEY_PREFIX = "eduars.workspace.discarded-local.v1:";

function getStorage(custom?: StorageLike | null): StorageLike | null {
  if (custom !== undefined) return custom;
  if (typeof localStorage === "undefined") return null;
  return localStorage;
}

export function countWorkspaceItems(state: ClassroomState): ConflictCountSnapshot {
  const classes = state.classes?.length ?? 0;
  const students = (state.classes ?? []).reduce((sum, c) => sum + (c.students?.length ?? 0), 0);
  const boards = state.boards?.length ?? 0;
  const lessons = state.lessons?.length ?? 0;
  const quizzes = (state.quizzes ?? []).filter((q) => !q.template).length;
  const normalPages = state.normalPages?.docs?.length ?? 0;
  const stationPlans = Object.keys(state.stationPlans ?? {}).length;
  return { classes, students, boards, lessons, quizzes, normalPages, stationPlans };
}

export function summarizeWorkspaceConflict(local: ClassroomState, server: ClassroomState): WorkspaceConflictSummary {
  return {
    local: countWorkspaceItems(local),
    server: countWorkspaceItems(server),
  };
}

export function saveConflictBackup(conflict: WorkspaceConflict, storage?: StorageLike | null): boolean {
  const store = getStorage(storage);
  if (!store) return false;
  try {
    store.setItem(CONFLICT_KEY_PREFIX + conflict.ownerKey, JSON.stringify(conflict));
    return true;
  } catch {
    return false;
  }
}

export function readConflictBackup(ownerKey: string, storage?: StorageLike | null): WorkspaceConflict | null {
  const store = getStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(CONFLICT_KEY_PREFIX + ownerKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceConflict>;
    if (!parsed.localState || !parsed.serverState || typeof parsed.serverRevision !== "number") return null;
    const localState = normalizeClassroomState(parsed.localState, parsed.localState.uiLang);
    const serverState = normalizeClassroomState(parsed.serverState, parsed.serverState.uiLang);
    return {
      localState,
      serverState,
      localRevision: typeof parsed.localRevision === "number" ? parsed.localRevision : 0,
      serverRevision: parsed.serverRevision,
      detectedAt: typeof parsed.detectedAt === "number" ? parsed.detectedAt : Date.now(),
      ownerKey,
      summary: summarizeWorkspaceConflict(localState, serverState),
    };
  } catch {
    return null;
  }
}

export function clearConflictBackup(ownerKey: string, storage?: StorageLike | null): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.removeItem(CONFLICT_KEY_PREFIX + ownerKey);
  } catch {
    /* ignore storage errors */
  }
}

export function saveDiscardedLocalBackup(
  ownerKey: string,
  state: ClassroomState,
  replacedByRevision: number,
  storage?: StorageLike | null,
): DiscardedLocalBackup {
  const backup: DiscardedLocalBackup = {
    state,
    savedAt: Date.now(),
    replacedByRevision,
    ownerKey,
  };
  const store = getStorage(storage);
  if (store) {
    try {
      store.setItem(DISCARDED_KEY_PREFIX + ownerKey, JSON.stringify(backup));
    } catch {
      /* ignore quota error */
    }
  }
  return backup;
}

export function readDiscardedLocalBackup(ownerKey: string, storage?: StorageLike | null): DiscardedLocalBackup | null {
  const store = getStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(DISCARDED_KEY_PREFIX + ownerKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DiscardedLocalBackup>;
    if (!parsed.state || typeof parsed.savedAt !== "number") return null;
    return {
      state: normalizeClassroomState(parsed.state, parsed.state.uiLang),
      savedAt: parsed.savedAt,
      replacedByRevision: typeof parsed.replacedByRevision === "number" ? parsed.replacedByRevision : 0,
      ownerKey,
    };
  } catch {
    return null;
  }
}

export function clearDiscardedLocalBackup(ownerKey: string, storage?: StorageLike | null): void {
  const store = getStorage(storage);
  if (!store) return;
  try {
    store.removeItem(DISCARDED_KEY_PREFIX + ownerKey);
  } catch {
    /* ignore storage errors */
  }
}

function mergeById<T extends { id: string }>(serverItems: T[], localItems: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of serverItems) map.set(item.id, item);
  for (const item of localItems) map.set(item.id, item);
  return [...map.values()];
}

function mergeRecord<T>(serverRec: Record<string, T> | undefined, localRec: Record<string, T> | undefined): Record<string, T> {
  return { ...(serverRec ?? {}), ...(localRec ?? {}) };
}

function mergeSubjectMaterials(
  server: ClassroomState["subjectMaterials"] | undefined,
  local: ClassroomState["subjectMaterials"] | undefined,
): ClassroomState["subjectMaterials"] {
  const rooms = new Set([...Object.keys(server ?? {}), ...Object.keys(local ?? {})]);
  const next: ClassroomState["subjectMaterials"] = {};
  for (const room of rooms) {
    next[room] = mergeById(server?.[room] ?? [], local?.[room] ?? []);
  }
  return next;
}

/**
 * Non-destructive union merge: preserves server-only entities while keeping local additions and edits.
 */
export function mergeWorkspaceStates(local: ClassroomState, server: ClassroomState): ClassroomState {
  const classes = mergeById(server.classes ?? [], local.classes ?? []);
  const pages = mergeById(server.normalPages?.docs ?? [], local.normalPages?.docs ?? []);
  const wall = mergeById(server.wallApproved ?? [], local.wallApproved ?? []);
  // Something kept on either side is not also in the trash or waiting for approval.
  const except = <T extends { id: string }>(items: T[], kept: { id: string }[]) => items.filter((item) => !kept.some((other) => other.id === item.id));
  const results = new Map([...(local.typingResults ?? []), ...(server.typingResults ?? [])].map((row) => [JSON.stringify([row.name, row.wpm, row.acc]), row]));
  const merged: ClassroomState = {
    ...server,
    ...local,
    classes,
    boards: mergeById(server.boards ?? [], local.boards ?? []),
    lessons: mergeById(server.lessons ?? [], local.lessons ?? []),
    quizzes: mergeById(server.quizzes ?? [], local.quizzes ?? []),
    normalPages: {
      ...(server.normalPages ?? local.normalPages),
      ...(local.normalPages ?? server.normalPages),
      docs: pages,
      trash: except(mergeById(server.normalPages?.trash ?? [], local.normalPages?.trash ?? []), pages),
    },
    classTrash: except(mergeById(server.classTrash ?? [], local.classTrash ?? []), classes),
    wallApproved: wall,
    wallPending: except(mergeById(server.wallPending ?? [], local.wallPending ?? []), wall),
    quizReports: mergeById(server.quizReports ?? [], local.quizReports ?? []).sort((a, b) => b.playedAt - a.playedAt),
    typingResults: [...results.values()],
    books: mergeRecord(server.books, local.books),
    bookGoal: mergeRecord(server.bookGoal, local.bookGoal),
    seating: mergeRecord(server.seating, local.seating),
    groups: mergeRecord(server.groups, local.groups),
    groupRules: mergeRecord(server.groupRules, local.groupRules),
    groupSettings: mergeRecord(server.groupSettings, local.groupSettings),
    stationPlans: mergeRecord(server.stationPlans, local.stationPlans),
    dayPlans: mergeRecord(server.dayPlans, local.dayPlans),
    favorites: Array.from(new Set([...(server.favorites ?? []), ...(local.favorites ?? [])])),
    checklist: mergeById(server.checklist ?? [], local.checklist ?? []),
    trafficLevel: local.trafficLevel ?? server.trafficLevel ?? "quiet",
    brainFavs: Array.from(new Set([...(server.brainFavs ?? []), ...(local.brainFavs ?? [])])),
    videoSetup: (local.videoSetup?.link || local.videoSetup?.title || local.videoSetup?.pauses?.length || local.videoSetup?.fileName) ? local.videoSetup : server.videoSetup,
    subjectMaterials: mergeSubjectMaterials(server.subjectMaterials, local.subjectMaterials),
    boardWidgetFavs: Array.from(new Set([...(server.boardWidgetFavs ?? []), ...(local.boardWidgetFavs ?? [])])),
    boardWidgetRecent: Array.from(new Set([...(local.boardWidgetRecent ?? []), ...(server.boardWidgetRecent ?? [])])).slice(0, 8),
  };
  return normalizeClassroomState(merged, local.uiLang || server.uiLang);
}

/** A conflict found when the page opens: unsaved work here, and something newer on the server. */
export function conflictFrom(
  ownerKey: string,
  local: { revision: number; state: ClassroomState },
  server: { revision: number; stateJson: string },
  storage?: StorageLike | null,
) {
  const result = applyWorkspaceSaveOutcome({
    ownerKey,
    localState: local.state,
    localRevision: local.revision,
    response: { ok: false, conflict: true, ...server },
    storage,
  });
  if (result.kind !== "conflict") throw new Error("conflict-expected");
  return result;
}

export type SaveOutcomeInput = {
  ownerKey: string;
  localState: ClassroomState;
  localRevision: number;
  response:
    | { ok: true; revision: number }
    | { ok: false; conflict: true; revision: number; stateJson: string }
    | { ok: false; error: string; message?: string };
  storage?: StorageLike | null;
};

export type SaveOutcomeResult =
  | { kind: "saved"; revision: number }
  | { kind: "rejected"; message: string }
  | { kind: "conflict"; conflict: WorkspaceConflict; preservedLocalState: ClassroomState };

/**
 * Pure conflict-handling transition.
 * Guarantee: on conflict, localState is NEVER overwritten; it is backed up to local storage
 * and returned unchanged alongside the server snapshot for explicit teacher resolution.
 */
export function applyWorkspaceSaveOutcome(input: SaveOutcomeInput): SaveOutcomeResult {
  if (input.response.ok) {
    clearConflictBackup(input.ownerKey, input.storage);
    return { kind: "saved", revision: input.response.revision };
  }
  if ("error" in input.response) {
    return {
      kind: "rejected",
      message: input.response.message || "Ugyldige data blev afvist. Tidligere gemte data er bevaret.",
    };
  }
  const serverState = normalizeClassroomState(JSON.parse(input.response.stateJson) as ClassroomState);
  const conflict: WorkspaceConflict = {
    localState: input.localState,
    serverState,
    localRevision: input.localRevision,
    serverRevision: input.response.revision,
    detectedAt: Date.now(),
    ownerKey: input.ownerKey,
    summary: summarizeWorkspaceConflict(input.localState, serverState),
  };
  saveConflictBackup(conflict, input.storage);
  return {
    kind: "conflict",
    conflict,
    preservedLocalState: input.localState,
  };
}
