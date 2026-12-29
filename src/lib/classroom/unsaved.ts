import { classroomOwner, loadState, normalizeClassroomState, saveState, setClassroomOwner, type ClassroomState } from "./storage";
import { publishClassroomSync } from "./present-sync";

/**
 * Remembers in this browser that a teacher has changes the server has not confirmed, so the next visit does not
 * replace them with the server's older copy. The changes themselves are in the normal local copy, and are only
 * moved aside under the teacher's own key when somebody else takes over the browser.
 */
const MARK = "eduars.workspace.unsaved.v1:";
const REVISION = "eduars.workspace.revision.v1:";
const ASIDE = "eduars.workspace.unsaved-copy.v1:";

export type UnsavedWork = { revision: number; state: ClassroomState };

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* full or private storage: the open page still has the changes */
  }
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

/** The revision the first unsaved change was based on is kept until everything is saved. */
export function markUnsaved(owner: string, revision: number) {
  if (!read(MARK + owner)) write(MARK + owner, { revision });
}

export function clearUnsaved(owner: string) {
  localStorage.removeItem(MARK + owner);
  localStorage.removeItem(ASIDE + owner);
}

export function readUnsaved(owner: string): UnsavedWork | null {
  const mark = read<{ revision?: number }>(MARK + owner);
  if (!mark) return null;
  const aside = read<ClassroomState>(ASIDE + owner);
  if (aside?.version === 1) return { revision: Number(mark.revision) || 0, state: normalizeClassroomState(aside, aside.uiLang) };
  return classroomOwner() === owner ? { revision: Number(mark.revision) || 0, state: loadState() } : null;
}

/** The last revision this browser has seen, for when the page opens without contact with the server. */
export function rememberRevision(owner: string, revision: number) {
  write(REVISION + owner, revision);
}

export function lastRevision(owner: string): number {
  return Number(read<number>(REVISION + owner)) || 0;
}

/** Call before the local copy is replaced by anybody else's. */
export function setAsideUnsaved() {
  const owner = classroomOwner();
  if (!owner || owner === "guest") return;
  const unsaved = readUnsaved(owner);
  if (unsaved) write(ASIDE + owner, unsaved.state);
}

/** Makes this the browser's shared copy. The owner is set first, so other tabs never read it as somebody else's. */
export function takeOverLocal(owner: string, state: ClassroomState) {
  if (classroomOwner() !== owner) setAsideUnsaved();
  setClassroomOwner(owner);
  saveState(state);
  localStorage.removeItem(ASIDE + owner);
}

/** True when the browser's shared copy belongs to this teacher (or to a guest, when nobody is signed in). */
export function ownsLocalCopy(owner: string) {
  return (classroomOwner() ?? "guest") === owner;
}

/** Another teacher may have signed in in another tab. Then this tab must not write into their copy. */
export function saveLocal(owner: string, state: ClassroomState): boolean {
  if (ownsLocalCopy(owner)) {
    saveState(state);
    publishClassroomSync();
    return true;
  }
  if (owner !== "guest") write(ASIDE + owner, state);
  return false;
}

/** The same work, whatever the order of the fields. The address decides the language, so it does not count. */
export function sameWork(a: ClassroomState, b: ClassroomState): boolean {
  const text = (state: ClassroomState) =>
    JSON.stringify({ ...normalizeClassroomState(state, "da"), uiLang: "da" }, (_key, value) =>
      value && typeof value === "object" && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([x], [y]) => (x < y ? -1 : 1))) : value,
    );
  return text(a) === text(b);
}
