import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { uid } from "../../lib/classroom/id";
import {
  activeClass,
  classroomOwner,
  emptyState,
  enlargeBoards,
  loadState,
  migrateLegacyLocalToolData,
  normalizeClassroomState,
  presentStudents,
  saveState,
  setClassroomOwner,
  stripInventedStarter,
  type ClassRecord,
  type ClassroomState,
  type Student,
} from "../../lib/classroom/storage";
import {
  captureGuestPending,
  clearGuestPending,
  guestStateHasMigratableWork,
  inventoryGuestMaterials,
  readGuestPending,
  type GuestMaterial,
  type GuestResolution,
} from "../../lib/classroom/guest-migrate";
import { guestCopy } from "../../lib/classroom/guest-i18n";
import { noticeText } from "../../lib/classroom/status-texts";
import { messages, type Messages } from "../../lib/classroom/i18n";
import { uiLangToHtmlLang, type ModeId, type ThemeId, type UiLang } from "../../lib/classroom/themes";
import { clearUnsaved, lastRevision, markUnsaved, ownsLocalCopy, readUnsaved, rememberRevision, sameWork, saveLocal, takeOverLocal } from "../../lib/classroom/unsaved";
import { getPlatformSession, loadTeacherWorkspace, saveTeacherWorkspace } from "../../lib/platform-api";
import { CLASSROOM_SYNC, isPresentationPath, isTeacherRemotePath, publishClassroomSync } from "../../lib/classroom/present-sync";
import {
  applyWorkspaceSaveOutcome,
  conflictFrom,
  summarizeWorkspaceConflict,
  clearConflictBackup,
  clearDiscardedLocalBackup,
  mergeWorkspaceStates,
  readConflictBackup,
  readDiscardedLocalBackup,
  saveDiscardedLocalBackup,
  type DiscardedLocalBackup,
  type WorkspaceConflict,
} from "../../lib/classroom/workspace-conflict";

export type SaveStatus = "local" | "saving" | "saved" | "offline" | "error" | "conflict" | "pending";

export type GuestPrompt = {
  materials: GuestMaterial[];
  accountClassNames: string[];
  accountBoardTitles: string[];
  accountLessonTitles: string[];
  error: string | null;
  busy: boolean;
  cancelled: boolean;
};

type Ctx = {
  state: ClassroomState;
  setState: (fn: (s: ClassroomState) => ClassroomState) => void;
  t: Messages;
  cls: ClassRecord | null;
  present: Student[];
  ready: boolean;
  saveStatus: SaveStatus;
  saveDetail: string | null;
  userEmail: string | null;
  guestPrompt: GuestPrompt | null;
  resolveGuest: (resolutions: GuestResolution[]) => void;
  cancelGuest: () => void;
  retryGuest: () => void;
  resumeGuest: () => void;
  workspaceConflict: WorkspaceConflict | null;
  conflictBusy: boolean;
  conflictError: string | null;
  discardedLocalBackup: DiscardedLocalBackup | null;
  resolveConflictKeepLocal: () => Promise<void>;
  resolveConflictMerge: () => Promise<void>;
  resolveConflictUseServer: () => void;
  restoreDiscardedLocal: () => Promise<void>;
  dismissDiscardedBackup: () => void;
};

const ClassroomCtx = createContext<Ctx | null>(null);

export function applyUrlLocale(state: ClassroomState, urlLang: UiLang): ClassroomState {
  return state.uiLang === urlLang ? state : { ...state, uiLang: urlLang };
}

const RETRY_SECONDS = [5, 15, 30, 60];
const OTHER_TEACHER = "En anden er logget ind i denne browser. Dine seneste ændringer er gemt her og venter, til du logger ind igen.";

export function ClassroomProvider({
  children,
  initialLang,
}: {
  children: ReactNode;
  initialLang: UiLang;
}) {
  const [state, setRaw] = useState<ClassroomState>(() => emptyState(initialLang));
  const [ready, setReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("local");
  const [saveDetail, setSaveDetail] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [guestPrompt, setGuestPrompt] = useState<GuestPrompt | null>(null);
  const [workspaceConflict, setWorkspaceConflict] = useState<WorkspaceConflict | null>(null);
  const [conflictBusy, setConflictBusy] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [discardedLocalBackup, setDiscardedLocalBackup] = useState<DiscardedLocalBackup | null>(null);
  const revision = useRef(0);
  const loggedIn = useRef(false);
  const ownerKeyRef = useRef("guest");
  const conflictHold = useRef(false);
  const saveTimer = useRef<number | null>(null);
  const saveChain = useRef(Promise.resolve());
  const latest = useRef(state);
  /** True from a change is made until the server has confirmed it. */
  const unsaved = useRef(false);
  const retry = useRef<{ timer: number | null; tries: number }>({ timer: null, tries: 0 });
  const pendingGuest = useRef<{
    guest: ClassroomState;
    account: ClassroomState;
    userId: string;
    idempotencyKey: string;
    lastResolutions: GuestResolution[] | null;
  } | null>(null);
  const guestBusy = useRef(false);
  const guestHold = useRef(false);
  latest.current = state;

  const persistRemote = useCallback(async (next: ClassroomState) => {
    if (isPresentationPath() || isTeacherRemotePath()) {
      setSaveStatus("local");
      return;
    }
    if (!loggedIn.current) {
      setSaveStatus("local");
      return;
    }
    if (guestHold.current) {
      setSaveStatus("pending");
      return;
    }
    if (conflictHold.current) {
      setSaveStatus("conflict");
      return;
    }
    if (retry.current.timer) window.clearTimeout(retry.current.timer);
    retry.current.timer = null;
    if (!navigator.onLine) {
      setSaveStatus("offline");
      return;
    }
    setSaveStatus("saving");
    const run = saveChain.current.then(async () => {
      if (conflictHold.current) {
        setSaveStatus("conflict");
        return;
      }
      const attemptRevision = revision.current;
      const result = await saveTeacherWorkspace({ data: { ownerId: ownerKeyRef.current, revision: attemptRevision, stateJson: JSON.stringify(next) } });
      retry.current.tries = 0;
      const outcome = applyWorkspaceSaveOutcome({
        ownerKey: ownerKeyRef.current,
        localState: next,
        localRevision: attemptRevision,
        response: result,
      });
      // The server already has exactly this, e.g. when the answer to an earlier save was lost.
      const alreadySaved = outcome.kind === "conflict" && sameWork(next, outcome.conflict.serverState);
      if (alreadySaved) clearConflictBackup(ownerKeyRef.current);
      if (outcome.kind === "conflict" && !alreadySaved) {
        // NEVER silently overwrite local teacher changes.
        conflictHold.current = true;
        setWorkspaceConflict(outcome.conflict);
        setConflictError(null);
        setSaveDetail(null);
        setSaveStatus("conflict");
        return;
      }
      if (outcome.kind === "rejected") {
        setSaveDetail(outcome.message);
        setSaveStatus("error");
        return;
      }
      revision.current = outcome.kind === "conflict" ? outcome.conflict.serverRevision : outcome.revision;
      rememberRevision(ownerKeyRef.current, revision.current);
      if (JSON.stringify(latest.current) === JSON.stringify(next)) {
        unsaved.current = false;
        clearUnsaved(ownerKeyRef.current);
      }
      setSaveDetail(null);
      setSaveStatus("saved");
    });
    saveChain.current = run.catch(() => {
      setSaveDetail(null);
      setSaveStatus(navigator.onLine ? "error" : "offline");
      // Try again without waiting for the teacher's next change.
      const wait = RETRY_SECONDS[Math.min(retry.current.tries++, RETRY_SECONDS.length - 1)];
      if (retry.current.timer) window.clearTimeout(retry.current.timer);
      retry.current.timer = window.setTimeout(() => void persistRemote(latest.current), wait * 1000);
    });
    await saveChain.current;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = applyUrlLocale(loadState(), initialLang);
      try {
        const session = await getPlatformSession();
        if (session.user) {
          loggedIn.current = true;
          ownerKeyRef.current = session.user.id;
          setUserEmail(session.user.email);
          const existingDiscarded = readDiscardedLocalBackup(session.user.id);
          if (existingDiscarded && !cancelled) setDiscardedLocalBackup(existingDiscarded);
          const remote = await loadTeacherWorkspace();
          if (!cancelled) {
            revision.current = remote.revision;
            rememberRevision(session.user.id, remote.revision);
            const parsed = stripInventedStarter(normalizeClassroomState(JSON.parse(remote.stateJson) as ClassroomState));
            const owner = classroomOwner();
            const pendingRecord = readGuestPending();
            const guestSource = pendingRecord?.guest ?? loaded;
            const guestWork =
              Boolean(pendingRecord) ||
              ((!owner || owner === "guest") && guestStateHasMigratableWork(guestSource));
            if (guestWork) {
              const guest = stripInventedStarter(normalizeClassroomState(migrateLegacyLocalToolData(guestSource).state));
              const captured = captureGuestPending(guest, session.user.id);
              pendingGuest.current = {
                guest,
                account: parsed,
                userId: session.user.id,
                idempotencyKey: captured.idempotencyKey,
                lastResolutions: null,
              };
              guestHold.current = true;
              setGuestPrompt({
                materials: inventoryGuestMaterials(parsed, guest),
                accountClassNames: parsed.classes.map((item) => item.name),
                accountBoardTitles: parsed.boards.map((item) => item.title),
                accountLessonTitles: parsed.lessons.map((item) => item.title),
                error: null,
                busy: false,
                cancelled: false,
              });
              setRaw(applyUrlLocale(guest, initialLang));
              setSaveStatus("pending");
              setReady(true);
              return;
            }
            const existingConflict = readConflictBackup(session.user.id);
            if (existingConflict && !cancelled) {
              const refreshedConflict: WorkspaceConflict = {
                ...existingConflict,
                serverState: parsed,
                serverRevision: remote.revision,
              };
              conflictHold.current = true;
              setWorkspaceConflict(refreshedConflict);
              // Changes made while the question was open are newer than the backup.
              const localState = readUnsaved(session.user.id)?.state ?? existingConflict.localState;
              refreshedConflict.localState = localState;
              refreshedConflict.summary = summarizeWorkspaceConflict(localState, parsed);
              setRaw(applyUrlLocale(localState, initialLang));
              takeOverLocal(session.user.id, localState);
              setSaveStatus("conflict");
              setReady(true);
              return;
            }
            const left = readUnsaved(session.user.id);
            if (left && !sameWork(left.state, parsed)) {
              // The last visit ended before the server had everything. Show that work, never the older copy.
              const local = applyUrlLocale(left.state, initialLang);
              setRaw(local);
              takeOverLocal(session.user.id, left.state);
              unsaved.current = true;
              if (remote.hasSnapshot && left.revision !== remote.revision && !isPresentationPath()) {
                const { conflict } = conflictFrom(session.user.id, left, { revision: remote.revision, stateJson: remote.stateJson });
                conflictHold.current = true;
                setWorkspaceConflict(conflict);
                setSaveStatus("conflict");
              } else {
                void persistRemote(local);
              }
              setReady(true);
              return;
            }
            if (left) clearUnsaved(session.user.id);
            const hydrated = applyUrlLocale(remote.hasSnapshot ? parsed : parsed?.classes ? parsed : loaded, initialLang);
            const legacyMigrated = migrateLegacyLocalToolData(
              normalizeClassroomState({
                ...hydrated,
                boards: enlargeBoards(Array.isArray(hydrated.boards) ? hydrated.boards : []),
              }),
            );
            const next = stripInventedStarter(legacyMigrated.state);
            setRaw(next);
            takeOverLocal(session.user.id, next);
            setSaveStatus(remote.hasSnapshot ? "saved" : "saving");
            setReady(true);
            const extrasGrew =
              legacyMigrated.migrated ||
              (next.checklist?.length ?? 0) > (parsed.checklist?.length ?? 0) ||
              (next.brainFavs?.length ?? 0) > (parsed.brainFavs?.length ?? 0) ||
              (Boolean(next.videoSetup?.title || next.videoSetup?.link) && !(parsed.videoSetup?.title || parsed.videoSetup?.link));
            const boardsGrew = JSON.stringify(next.boards) !== JSON.stringify(parsed.boards ?? []);
            if (!isTeacherRemotePath() && (!remote.hasSnapshot || extrasGrew || boardsGrew)) void persistRemote(next);
            return;
          }
        }
      } catch {
        setSaveStatus(navigator.onLine ? "error" : "offline");
        const owner = classroomOwner();
        if (!cancelled && owner && owner !== "guest") {
          // No answer is not the same as signed out. Keep the teacher's own copy, and check with the server on the
          // next save, which is refused if somebody else has signed in or the server has something newer.
          loggedIn.current = true;
          ownerKeyRef.current = owner;
          revision.current = readUnsaved(owner)?.revision ?? lastRevision(owner);
          setRaw(loaded);
          setReady(true);
          if (readUnsaved(owner)) {
            unsaved.current = true;
            retry.current.timer = window.setTimeout(() => void persistRemote(latest.current), RETRY_SECONDS[0] * 1000);
          }
          return;
        }
      }
      if (!cancelled) {
        const owner = classroomOwner();
        const wasTeacher = Boolean(owner) && owner !== "guest";
        const guestSafe = applyUrlLocale(stripInventedStarter(wasTeacher ? emptyState(initialLang) : loaded), initialLang);
        setRaw(guestSafe);
        // The session has ended. The next person at this computer must not find the teacher's classes.
        if (wasTeacher) takeOverLocal("guest", guestSafe);
        else setClassroomOwner("guest");
        setReady(true);
      }
    })();
    const flush = () => {
      if (saveTimer.current) {
        window.clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      if (loggedIn.current && !guestHold.current && unsaved.current) void persistRemote(latest.current);
    };
    const online = () => {
      if (loggedIn.current && !guestHold.current && unsaved.current) void persistRemote(latest.current);
    };
    window.addEventListener("online", online);
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      cancelled = true;
      if (retry.current.timer) window.clearTimeout(retry.current.timer);
      window.removeEventListener("online", online);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
    };
  }, [initialLang, persistRemote]);

  useEffect(() => {
    const pull = () => {
      // Signing out, or another teacher signing in, in another tab must not replace what is open here.
      if (!guestHold.current && !ownsLocalCopy(ownerKeyRef.current)) return;
      const next = loadState();
      setRaw((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === "eduars.classroom.v1") pull();
    };
    window.addEventListener("storage", onStorage);
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(CLASSROOM_SYNC);
      channel.onmessage = () => pull();
    } catch {
      channel = null;
    }
    return () => {
      window.removeEventListener("storage", onStorage);
      channel?.close();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (isTeacherRemotePath()) return;
    let cancelled = false;
    const pullRemote = async () => {
      if (!loggedIn.current || guestHold.current || conflictHold.current) return;
      if (saveStatus === "saving" || saveStatus === "pending") return;
      if (unsaved.current || saveTimer.current) return;
      try {
        const res = await fetch("/api/remote/state", { credentials: "include" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { revision?: number };
        if (!data.revision || data.revision <= revision.current) return;
        if (unsaved.current || saveTimer.current) return;
        const remote = await loadTeacherWorkspace();
        if (cancelled || remote.revision <= revision.current) return;
        if (unsaved.current || saveTimer.current) return;
        const parsed = stripInventedStarter(normalizeClassroomState(JSON.parse(remote.stateJson) as ClassroomState));
        revision.current = remote.revision;
        unsaved.current = false;
        setRaw(applyUrlLocale(parsed, initialLang));
        saveState(parsed);
        setClassroomOwner(ownerKeyRef.current);
        setSaveStatus("saved");
      } catch {
        /* board keeps the last saved classroom state if remote poll fails */
      }
    };
    const id = window.setInterval(() => void pullRemote(), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [ready, saveStatus, initialLang]);

  const setState = useCallback(
    (fn: (s: ClassroomState) => ClassroomState) => {
      setRaw((prev) => {
        const next = fn(prev);
        const owner = ownerKeyRef.current;
        if (guestHold.current) {
          saveState(next);
          publishClassroomSync();
        } else {
          if (owner !== "guest" && !isPresentationPath()) {
            unsaved.current = true;
            markUnsaved(owner, revision.current);
          }
          if (!saveLocal(owner, next)) setSaveDetail(OTHER_TEACHER);
        }
        if (saveTimer.current) window.clearTimeout(saveTimer.current);
        saveTimer.current = window.setTimeout(() => {
          saveTimer.current = null;
          void persistRemote(latest.current);
        }, 200);
        return next;
      });
    },
    [persistRemote],
  );

  const resolveGuest = useCallback(async (resolutions: GuestResolution[]) => {
    const pending = pendingGuest.current;
    if (!pending || guestBusy.current) return;
    guestBusy.current = true;
    pending.lastResolutions = resolutions;
    setGuestPrompt((prev) => (prev ? { ...prev, busy: true, error: null, cancelled: false } : prev));
    setSaveStatus("saving");
    try {
      const response = await fetch("/api/guest-migrate", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: pending.idempotencyKey,
          revision: revision.current,
          guestState: pending.guest,
          resolutions,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        conflict?: boolean;
        revision?: number;
        stateJson?: string;
        error?: string;
      };
      if (payload.conflict && payload.revision) revision.current = payload.revision;
      if (!response.ok || !payload.ok || !payload.stateJson) {
        const copy = guestCopy(latest.current.uiLang);
        setGuestPrompt((prev) => (prev ? { ...prev, busy: false, error: copy.failed } : prev));
        setSaveStatus(navigator.onLine ? "error" : "offline");
        return;
      }
      const next = normalizeClassroomState(JSON.parse(payload.stateJson) as ClassroomState);
      revision.current = payload.revision ?? revision.current;
      pendingGuest.current = null;
      guestHold.current = false;
      clearGuestPending();
      setGuestPrompt(null);
      setRaw(next);
      takeOverLocal(pending.userId, next);
      setSaveStatus("saved");
    } catch {
      const copy = guestCopy(latest.current.uiLang);
      setGuestPrompt((prev) => (prev ? { ...prev, busy: false, error: copy.failed } : prev));
      setSaveStatus(navigator.onLine ? "error" : "offline");
    } finally {
      guestBusy.current = false;
    }
  }, []);

  const cancelGuest = useCallback(() => {
    const pending = pendingGuest.current;
    if (!pending || guestBusy.current) return;
    guestHold.current = false;
    setRaw(pending.account);
    takeOverLocal(pending.userId, pending.account);
    setSaveStatus("pending");
    setGuestPrompt((prev) => (prev ? { ...prev, cancelled: true, busy: false } : prev));
  }, []);

  const retryGuest = useCallback(() => {
    const pending = pendingGuest.current;
    if (!pending?.lastResolutions) return;
    void resolveGuest(pending.lastResolutions);
  }, [resolveGuest]);

  const resumeGuest = useCallback(() => {
    const pending = pendingGuest.current;
    if (!pending) return;
    guestHold.current = true;
    setRaw(pending.guest);
    setSaveStatus("pending");
    setGuestPrompt((prev) => (prev ? { ...prev, cancelled: false, error: null } : prev));
  }, []);

  const commitResolvedState = useCallback(async (targetState: ClassroomState, baseRevision: number): Promise<boolean> => {
    setConflictBusy(true);
    setConflictError(null);
    setSaveStatus("saving");
    try {
      const result = await saveTeacherWorkspace({
        data: { ownerId: ownerKeyRef.current, revision: baseRevision, stateJson: JSON.stringify(targetState) },
      });
      const outcome = applyWorkspaceSaveOutcome({
        ownerKey: ownerKeyRef.current,
        localState: targetState,
        localRevision: baseRevision,
        response: result,
      });
      if (outcome.kind === "conflict") {
        conflictHold.current = true;
        setWorkspaceConflict(outcome.conflict);
        setSaveStatus("conflict");
        return false;
      }
      if (outcome.kind === "rejected") {
        setSaveDetail(outcome.message);
        setConflictError(outcome.message);
        setSaveStatus("error");
        return false;
      }
      conflictHold.current = false;
      revision.current = outcome.revision;
      rememberRevision(ownerKeyRef.current, outcome.revision);
      setRaw(targetState);
      saveLocal(ownerKeyRef.current, targetState);
      unsaved.current = false;
      clearUnsaved(ownerKeyRef.current);
      clearConflictBackup(ownerKeyRef.current);
      setWorkspaceConflict(null);
      setSaveStatus("saved");
      return true;
    } catch {
      setConflictError("Kunne ikke gemme valget. Dine lokale ændringer er stadig bevaret.");
      setSaveStatus(navigator.onLine ? "error" : "offline");
      return false;
    } finally {
      setConflictBusy(false);
    }
  }, []);

  const resolveConflictKeepLocal = useCallback(async () => {
    if (!workspaceConflict || conflictBusy) return;
    await commitResolvedState(latest.current, workspaceConflict.serverRevision);
  }, [workspaceConflict, conflictBusy, commitResolvedState]);

  const resolveConflictMerge = useCallback(async () => {
    if (!workspaceConflict || conflictBusy) return;
    const merged = mergeWorkspaceStates(latest.current, workspaceConflict.serverState);
    await commitResolvedState(merged, workspaceConflict.serverRevision);
  }, [workspaceConflict, conflictBusy, commitResolvedState]);

  const resolveConflictUseServer = useCallback(() => {
    if (!workspaceConflict || conflictBusy) return;
    const backup = saveDiscardedLocalBackup(ownerKeyRef.current, latest.current, workspaceConflict.serverRevision);
    setDiscardedLocalBackup(backup);
    conflictHold.current = false;
    revision.current = workspaceConflict.serverRevision;
    setRaw(workspaceConflict.serverState);
    saveLocal(ownerKeyRef.current, workspaceConflict.serverState);
    unsaved.current = false;
    clearUnsaved(ownerKeyRef.current);
    clearConflictBackup(ownerKeyRef.current);
    setWorkspaceConflict(null);
    setConflictError(null);
    setSaveStatus("saved");
  }, [workspaceConflict, conflictBusy]);

  const restoreDiscardedLocal = useCallback(async () => {
    if (!discardedLocalBackup || conflictBusy) return;
    // The backup is the only copy, so it stays until the server has it.
    if (!(await commitResolvedState(discardedLocalBackup.state, revision.current))) return;
    clearDiscardedLocalBackup(ownerKeyRef.current);
    setDiscardedLocalBackup(null);
  }, [discardedLocalBackup, conflictBusy, commitResolvedState]);

  const dismissDiscardedBackup = useCallback(() => {
    clearDiscardedLocalBackup(ownerKeyRef.current);
    setDiscardedLocalBackup(null);
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") document.documentElement.lang = uiLangToHtmlLang(state.uiLang);
  }, [state.uiLang]);
  const t = messages(state.uiLang);
  const cls = activeClass(state);
  const present = presentStudents(state);
  const value = useMemo(
    () => ({
      state,
      setState,
      t,
      cls,
      present,
      ready,
      saveStatus,
      saveDetail: noticeText(saveDetail, state.uiLang),
      userEmail,
      guestPrompt,
      resolveGuest,
      cancelGuest,
      retryGuest,
      resumeGuest,
      workspaceConflict,
      conflictBusy,
      conflictError: noticeText(conflictError, state.uiLang),
      discardedLocalBackup,
      resolveConflictKeepLocal,
      resolveConflictMerge,
      resolveConflictUseServer,
      restoreDiscardedLocal,
      dismissDiscardedBackup,
    }),
    [
      state,
      setState,
      t,
      cls,
      present,
      ready,
      saveStatus,
      saveDetail,
      userEmail,
      guestPrompt,
      resolveGuest,
      cancelGuest,
      retryGuest,
      resumeGuest,
      workspaceConflict,
      conflictBusy,
      conflictError,
      discardedLocalBackup,
      resolveConflictKeepLocal,
      resolveConflictMerge,
      resolveConflictUseServer,
      restoreDiscardedLocal,
      dismissDiscardedBackup,
    ],
  );

  return <ClassroomCtx.Provider value={value}>{children}</ClassroomCtx.Provider>;
}

export function useClassroom() {
  const ctx = useContext(ClassroomCtx);
  if (!ctx) throw new Error("ClassroomProvider missing");
  return ctx;
}

function migrateBrowserExtras(state: ClassroomState): ClassroomState {
  if (typeof localStorage === "undefined") return state;
  let next = {
    ...state,
    checklist: state.checklist ?? [],
    brainFavs: state.brainFavs ?? [],
    videoSetup: state.videoSetup ?? { link: "", title: "", before: "", after: "", pauses: [], source: "youtube", fileName: "" },
    subjectMaterials: state.subjectMaterials ?? {},
  };
  try {
    if (!next.checklist.length) {
      const parsed = JSON.parse(localStorage.getItem("eduars.checklist") ?? "[]") as ClassroomState["checklist"];
      if (Array.isArray(parsed) && parsed.length) next = { ...next, checklist: parsed };
    }
    if (!next.brainFavs.length) {
      const parsed = JSON.parse(localStorage.getItem("eduars.brain.fav") ?? "[]") as string[];
      if (Array.isArray(parsed) && parsed.length) next = { ...next, brainFavs: parsed };
    }
    const videoEmpty = !next.videoSetup.link && !next.videoSetup.title && !next.videoSetup.before && !next.videoSetup.after;
    if (videoEmpty) {
      const raw = localStorage.getItem("eduars.video");
      if (raw) {
        const parsed = JSON.parse(raw) as ClassroomState["videoSetup"];
        next = {
          ...next,
          videoSetup: {
            link: parsed.link ?? "",
            title: parsed.title ?? "",
            before: parsed.before ?? "",
            after: parsed.after ?? "",
            pauses: Array.isArray(parsed.pauses) ? parsed.pauses : [],
            source: parsed.source === "file" ? "file" : "youtube",
            fileName: parsed.fileName ?? "",
          },
        };
      }
    }
  } catch {
    /* leftover browser keys are optional cache */
  }
  return next;
}

export function upsertClass(name: string, names: string[], existing?: ClassRecord): ClassRecord {
  const students: Student[] = names
    .map((n) => n.trim())
    .filter(Boolean)
    .map((n) => {
      const prev = existing?.students.find((s) => s.name === n);
      return prev ?? { id: uid("st"), name: n };
    });
  return { id: existing?.id ?? uid("class"), name: name.trim() || "Klasse", students };
}

export function headerDate(d: Date, lang: UiLang) {
  const locale =
    lang === "da" ? "da-DK" : lang === "de" ? "de-DE" : lang === "sv" ? "sv-SE" : lang === "nb" ? "nb-NO" : "en-GB";
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(d);
  const rest = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(d);
  const week = isoWeek(d);
  const cap = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  const weekLabel = lang === "da" ? "Uge" : lang === "de" ? "KW" : lang === "sv" ? "Vecka" : lang === "nb" ? "Uke" : "Week";
  return `${cap} ${rest} · ${weekLabel} ${week}`;
}

function isoWeek(d: Date) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function setTheme(setState: Ctx["setState"], theme: ThemeId) {
  setState((s) => ({ ...s, theme }));
}
export function setMode(setState: Ctx["setState"], mode: ModeId) {
  setState((s) => ({ ...s, mode }));
}
export function setLang(setState: Ctx["setState"], uiLang: UiLang) {
  setState((s) => ({ ...s, uiLang }));
}
