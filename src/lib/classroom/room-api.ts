import { createServerFn } from "@tanstack/react-start";
import {
  closeOwnerRoomCodes,
  closeOwnerRooms,
  closeRoom,
  createRoom,
  getRoom,
  latestRoomForOwner,
  roomByTeacherToken,
  issueTeacherToken,
  verifyTeacherToken,
  joinStudent,
  joinManyStudents,
  leaveStudent,
  heartbeatStudent,
  postEvent,
  postManyEvents,
  simulateClassAnswers,
  publicRoom,
  setPayload,
  type RoomKind,
} from "./rooms";

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

function asKind(v: unknown): RoomKind {
  if (
    v === "quiz" ||
    v === "wall" ||
    v === "typing" ||
    v === "video" ||
    v === "lesson" ||
    v === "poll" ||
    v === "cloud" ||
    v === "exit"
  ) {
    return v;
  }
  throw new Error("bad-kind");
}

function asObj(v: unknown): Record<string, JsonValue> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return v as Record<string, JsonValue>;
}

async function disk() {
  return import("./rooms-disk.server");
}

async function ready(code?: string) {
  const store = await disk();
  store.hydrateRoomsFromDisk();
  try {
    const live = await import("../../server/live.server");
    if (code) {
      if (!getRoom(code)) await live.hydrateRoomFromPostgres(code);
    } else {
      await live.hydrateRoomsFromPostgres();
    }
  } catch {
    /* database may be unavailable in isolated engine tests */
  }
  return store;
}

async function persistOne(store: Awaited<ReturnType<typeof disk>>, code: string) {
  store.persistRoomToDisk(code);
  try {
    const live = await import("../../server/live.server");
    await live.persistRoomToPostgres(code);
  } catch {
    /* keep disk persist if database is down */
  }
}

async function markClosed(store: Awaited<ReturnType<typeof disk>>, codes: string[]) {
  for (const code of codes) {
    store.removeRoomFromDisk(code);
    try {
      const live = await import("../../server/live.server");
      await live.markRoomClosedInPostgres(code);
    } catch {
      /* ignore if db down */
    }
  }
}

export const openLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { kind: RoomKind; payload?: Record<string, JsonValue> }) => ({
    kind: asKind(d.kind),
    payload: asObj(d.payload),
  }))
  .handler(async ({ data }) => {
    const store = await ready();
    let ownerUserId: string | null = null;
    try {
      const { currentSession } = await import("../../server/session.server");
      const session = await currentSession();
      ownerUserId = session?.user?.id ?? null;
    } catch {
      ownerUserId = null;
    }
    const live = await import("../../server/live.server").catch(() => null);
    const open = async () => {
      const closedCodes = ownerUserId ? closeOwnerRoomCodes(data.kind, ownerUserId) : [];
      if (closedCodes.length) await markClosed(store, closedCodes);
      if (live) await live.assertCanOpenLiveSession(ownerUserId);
      const room = createRoom(data.kind, data.payload, ownerUserId);
      await persistOne(store, room.code);
      return { ok: true as const, code: room.code, teacherToken: room.teacherToken, room: publicRoom(room) };
    };
    try {
      if (live) return await live.withOwnerLiveSessionLock(ownerUserId, open);
      return await open();
    } catch (error) {
      if (error instanceof Error && error.message === "session-limit") {
        return { ok: false as const, error: "session-limit" as const };
      }
      throw error;
    }
  });

export const joinLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; name: string; studentId?: string }) => ({
    code: String(d.code ?? "").toUpperCase(),
    name: String(d.name ?? ""),
    studentId: d.studentId ? String(d.studentId) : undefined,
  }))
  .handler(async ({ data }) => {
    const store = await ready(data.code);
    const result = joinStudent(data.code, data.name, data.studentId);
    if (result.ok) await persistOne(store, data.code);
    return result;
  });

export const joinManyLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; count?: number }) => ({
    code: String(d.code ?? "").toUpperCase(),
    count: Math.max(1, Math.min(40, Number(d.count ?? 35) || 35)),
  }))
  .handler(async ({ data }) => {
    const store = await ready(data.code);
    const names = Array.from({ length: data.count }, (_, i) => `Elev ${i + 1}`);
    const result = joinManyStudents(data.code, names);
    if (result.ok) await persistOne(store, data.code);
    return result;
  });

export const leaveLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; studentId: string }) => ({
    code: String(d.code ?? "").toUpperCase(),
    studentId: String(d.studentId ?? ""),
  }))
  .handler(async ({ data }) => {
    const store = await ready(data.code);
    const result = leaveStudent(data.code, data.studentId);
    if (result.ok) await persistOne(store, data.code);
    return result;
  });

export const resumeLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { kind: RoomKind; teacherToken?: string; code?: string }) => ({
    kind: asKind(d.kind),
    teacherToken: d.teacherToken ? String(d.teacherToken) : "",
    code: d.code ? String(d.code).toUpperCase() : "",
  }))
  .handler(async ({ data }) => {
    await ready(data.code || undefined);
    if (data.teacherToken) {
      const room = data.code ? getRoom(data.code) : roomByTeacherToken(data.teacherToken);
      if (!room || room.kind !== data.kind || !verifyTeacherToken(room, data.teacherToken)) {
        return { ok: false as const, error: "missing" as const };
      }
      return {
        ok: true as const,
        code: room.code,
        teacherToken: data.teacherToken,
        room: publicRoom(room),
      };
    }
    try {
      const { currentSession } = await import("../../server/session.server");
      const session = await currentSession();
      if (session?.user?.id) {
        const room = latestRoomForOwner(data.kind, session.user.id);
        if (!room) return { ok: false as const, error: "missing" as const };
        const rotated = issueTeacherToken(room);
        const store = await disk();
        await persistOne(store, room.code);
        return {
          ok: true as const,
          code: room.code,
          teacherToken: rotated,
          room: publicRoom(room),
        };
      }
    } catch {
      /* unauthenticated resume is denied */
    }
    return { ok: false as const, error: "missing" as const };
  });

export const pollLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; studentId?: string }) => ({
    code: String(d.code ?? "").toUpperCase(),
    studentId: d.studentId ? String(d.studentId) : "",
  }))
  .handler(async ({ data }) => {
    await ready(data.code);
    if (data.studentId) {
      const beat = heartbeatStudent(data.code, data.studentId);
      if (beat.ok) return { ok: true as const, room: beat.room };
    }
    const room = getRoom(data.code);
    if (!room) return { ok: false as const, error: "missing" as const };
    return { ok: true as const, room: publicRoom(room) };
  });

export const postLiveEvent = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; type: string; body?: Record<string, JsonValue>; studentId?: string }) => ({
    code: String(d.code ?? "").toUpperCase(),
    type: String(d.type ?? ""),
    body: asObj(d.body),
    studentId: d.studentId ? String(d.studentId) : undefined,
  }))
  .handler(async ({ data }) => {
    const store = await ready(data.code);
    const result = postEvent(data.code, data.type, data.body, data.studentId);
    if (result.ok) await persistOne(store, data.code);
    return result;
  });

export const simulateLiveAnswers = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string }) => ({ code: String(d.code ?? "").toUpperCase() }))
  .handler(async ({ data }) => {
    const store = await ready(data.code);
    const result = simulateClassAnswers(data.code);
    if (result.ok) await persistOne(store, data.code);
    return result;
  });

export const postManyLiveEvents = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; events: Array<{ type: string; body?: Record<string, JsonValue>; studentId?: string }> }) => ({
    code: String(d.code ?? "").toUpperCase(),
    events: Array.isArray(d.events)
      ? d.events.slice(0, 40).map((event) => ({
          type: String(event.type ?? ""),
          body: asObj(event.body),
          studentId: event.studentId ? String(event.studentId) : undefined,
        }))
      : [],
  }))
  .handler(async ({ data }) => {
    const store = await ready(data.code);
    const result = postManyEvents(data.code, data.events);
    if (result.ok) await persistOne(store, data.code);
    return result;
  });

export const patchLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; teacherToken: string; payload: Record<string, JsonValue> }) => ({
    code: String(d.code ?? "").toUpperCase(),
    teacherToken: String(d.teacherToken ?? ""),
    payload: asObj(d.payload),
  }))
  .handler(async ({ data }) => {
    const store = await ready(data.code);
    const result = setPayload(data.code, data.payload, data.teacherToken);
    if (result.ok) await persistOne(store, data.code);
    return result;
  });

export const closeLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; teacherToken: string }) => ({
    code: String(d.code ?? "").toUpperCase(),
    teacherToken: String(d.teacherToken ?? ""),
  }))
  .handler(async ({ data }) => {
    const store = await ready(data.code);
    const existing = getRoom(data.code);
    const result = closeRoom(data.code, data.teacherToken);
    if (result.ok) await markClosed(store, [data.code, ...(existing?.ownerUserId ? closeOwnerRoomCodes(existing.kind, existing.ownerUserId) : [])]);
    return result;
  });
