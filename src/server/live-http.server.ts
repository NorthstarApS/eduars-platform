import {
  createRoom,
  getRoom,
  joinStudent,
  leaveStudent,
  heartbeatStudent,
  postEvent,
  publicRoom,
  roomView,
  studentRoom,
  type JsonValue,
  type RoomKind,
} from "../lib/classroom/rooms";

const KINDS: RoomKind[] = ["quiz", "wall", "typing", "video", "lesson", "poll", "cloud", "exit"];

export function asKind(v: unknown): RoomKind {
  if (typeof v === "string" && (KINDS as string[]).includes(v)) return v as RoomKind;
  throw new Error("bad-kind");
}

export function asPayload(v: unknown): Record<string, JsonValue> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return v as Record<string, JsonValue>;
}

async function disk() {
  return import("../lib/classroom/rooms-disk.server");
}

export async function readyLive(code?: string) {
  const store = await disk();
  store.hydrateRoomsFromDisk();
  try {
    const live = await import("./live.server");
    if (code) {
      if (!getRoom(code)) {
        await live.hydrateRoomFromPostgres(code);
      }
    } else {
      await live.hydrateRoomsFromPostgres();
    }
  } catch {
    /* database may be unavailable in isolated engine tests */
  }
  return store;
}

export async function persistLiveRoom(store: Awaited<ReturnType<typeof disk>>, code: string) {
  store.persistRoomToDisk(code);
  try {
    const live = await import("./live.server");
    await live.persistRoomToPostgres(code);
  } catch {
    /* keep disk persist if database is down */
  }
}

export async function persistLive(store: Awaited<ReturnType<typeof disk>>) {
  store.persistRoomsToDisk();
  try {
    const live = await import("./live.server");
    await live.persistRoomsToPostgres();
  } catch {
    /* keep disk persist if database is down */
  }
}

export async function openHttpRoom(kind: RoomKind, payload: Record<string, JsonValue>, ownerUserId: string | null) {
  const store = await readyLive();
  const live = await import("./live.server");
  return live.withOwnerLiveSessionLock(ownerUserId, async () => {
    await live.assertCanOpenLiveSession(ownerUserId);
    const room = createRoom(kind, payload, ownerUserId);
    await persistLiveRoom(store, room.code);
    return { ok: true as const, code: room.code, teacherToken: room.teacherToken, room: publicRoom(room) };
  });
}

export async function joinHttpRoom(code: string, name: string, studentId?: string) {
  const store = await readyLive(code);
  const result = joinStudent(code, name, studentId);
  if (result.ok) await persistLiveRoom(store, code);
  if (!result.ok) return result;
  return forStudent(code, result);
}

/** Answers to students never carry the rest of the class. */
export function forStudent<T extends { ok: boolean }>(code: string, result: T, studentId?: string): T {
  const room = getRoom(code);
  if (!result.ok || !room || !("room" in result)) return result;
  const own = studentId ?? (result as { student?: { id: string } }).student?.id;
  return { ...result, room: studentRoom(room, own) };
}

export async function pollHttpRoom(code: string, studentId?: string, teacherToken?: string) {
  await readyLive(code);
  if (studentId) heartbeatStudent(code, studentId);
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  return { ok: true as const, ...roomView(room, { studentId, teacherToken }) };
}

export async function heartbeatHttpRoom(code: string, studentId: string) {
  if (!studentId) return { ok: false as const, error: "not-joined" as const };
  await readyLive(code);
  const beat = heartbeatStudent(code, studentId);
  if (!beat.ok) return beat;
  return forStudent(code, beat, studentId);
}

const STUDENT_EVENT_TYPES = new Set(["answer", "vote", "note", "word", "exit", "progress"]);

export async function eventHttpRoom(code: string, type: string, body: Record<string, JsonValue>, studentId: string) {
  if (!STUDENT_EVENT_TYPES.has(type)) return { ok: false as const, error: "bad-type" as const };
  if (!studentId) return { ok: false as const, error: "not-joined" as const };
  const store = await readyLive(code);
  const result = postEvent(code, type, body, studentId);
  if (result.ok) await persistLiveRoom(store, code);
  if (!result.ok) return result;
  return forStudent(code, result, studentId);
}

export async function leaveHttpRoom(code: string, studentId: string) {
  const store = await readyLive(code);
  const result = leaveStudent(code, studentId);
  if (result.ok) await persistLiveRoom(store, code);
  if (!result.ok) return result;
  return forStudent(code, result, studentId);
}
