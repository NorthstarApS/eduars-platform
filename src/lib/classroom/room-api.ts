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
  simulateClassAnswers,
  publicRoom,
  roomView,
  studentRoom,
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

type Limited = { ok: false; error: "rate-limited"; retryAfterSec: number };

/** Same limits and buckets as the REST routes. */
async function limited(kind: "join" | "event", code: string): Promise<Limited | null> {
  const limits = await import("../../server/live-limits.server");
  const ip = await limits.currentClientIp();
  const hit = kind === "join" ? limits.joinLimit(ip, code) : limits.eventLimit(ip, code);
  return hit ? { ok: false, error: "rate-limited", retryAfterSec: hit.retryAfterSec } : null;
}

async function unknownCode(kind: "join" | "event" | "poll"): Promise<Limited | { ok: false; error: "missing" }> {
  const limits = await import("../../server/live-limits.server");
  const hit = limits.missingLimit(kind, await limits.currentClientIp());
  return hit ? { ok: false, error: "rate-limited", retryAfterSec: hit.retryAfterSec } : { ok: false, error: "missing" };
}

function ownRoom(code: string, studentId: string) {
  const room = getRoom(code);
  return room ? studentRoom(room, studentId) : null;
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
    const closedCodes = ownerUserId ? closeOwnerRoomCodes(data.kind, ownerUserId) : [];
    if (closedCodes.length) await markClosed(store, closedCodes);
    const room = createRoom(data.kind, data.payload, ownerUserId);
    await persistOne(store, room.code);
    return { ok: true as const, code: room.code, teacherToken: room.teacherToken, room: publicRoom(room) };
  });

export const joinLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; name: string; studentId?: string }) => ({
    code: String(d.code ?? "").toUpperCase(),
    name: String(d.name ?? ""),
    studentId: d.studentId ? String(d.studentId) : undefined,
  }))
  .handler(async ({ data }) => {
    const blocked = await limited("join", data.code);
    if (blocked) return blocked;
    const store = await ready(data.code);
    const result = joinStudent(data.code, data.name, data.studentId);
    if (!result.ok) return result.error === "missing" ? unknownCode("join") : result;
    await persistOne(store, data.code);
    return { ...result, room: ownRoom(data.code, result.student.id) ?? result.room };
  });

export const joinManyLiveRoom = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; teacherToken: string; count?: number }) => ({
    code: String(d.code ?? "").toUpperCase(),
    teacherToken: String(d.teacherToken ?? ""),
    count: Math.max(1, Math.min(40, Number(d.count ?? 35) || 35)),
  }))
  .handler(async ({ data }) => {
    const blocked = await limited("join", data.code);
    if (blocked) return blocked;
    const store = await ready(data.code);
    const room = getRoom(data.code);
    if (!room) return unknownCode("join");
    // Fills the room with practice students, so it is the teacher's button only.
    if (!verifyTeacherToken(room, data.teacherToken)) return { ok: false as const, error: "forbidden" as const };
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
    if (!result.ok) return result;
    await persistOne(store, data.code);
    return { ...result, room: ownRoom(data.code, data.studentId) ?? result.room };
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
  .validator((d: { code: string; studentId?: string; teacherToken?: string }) => ({
    code: String(d.code ?? "").toUpperCase(),
    studentId: d.studentId ? String(d.studentId) : "",
    teacherToken: d.teacherToken ? String(d.teacherToken) : "",
  }))
  .handler(async ({ data }) => {
    await ready(data.code);
    if (data.studentId) heartbeatStudent(data.code, data.studentId);
    const room = getRoom(data.code);
    if (!room) return unknownCode("poll");
    return { ok: true as const, ...roomView(room, data) };
  });

export const postLiveEvent = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; type: string; body?: Record<string, JsonValue>; studentId?: string }) => ({
    code: String(d.code ?? "").toUpperCase(),
    type: String(d.type ?? ""),
    body: asObj(d.body),
    studentId: d.studentId ? String(d.studentId) : undefined,
  }))
  .handler(async ({ data }) => {
    const blocked = await limited("event", data.code);
    if (blocked) return blocked;
    if (!data.studentId) return { ok: false as const, error: "not-joined" as const };
    const store = await ready(data.code);
    const result = postEvent(data.code, data.type, data.body, data.studentId);
    if (!result.ok) return result.error === "missing" ? unknownCode("event") : result;
    await persistOne(store, data.code);
    return { ...result, room: ownRoom(data.code, data.studentId) ?? result.room };
  });

export const simulateLiveAnswers = createServerFn({ method: "POST", strict: false })
  .validator((d: { code: string; teacherToken: string }) => ({
    code: String(d.code ?? "").toUpperCase(),
    teacherToken: String(d.teacherToken ?? ""),
  }))
  .handler(async ({ data }) => {
    const store = await ready(data.code);
    const room = getRoom(data.code);
    if (!room) return { ok: false as const, error: "missing" as const };
    if (!verifyTeacherToken(room, data.teacherToken)) return { ok: false as const, error: "forbidden" as const };
    const result = simulateClassAnswers(data.code);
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
