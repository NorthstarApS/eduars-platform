import {
  createRoom,
  getRoom,
  joinStudent,
  publicRoom,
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

export async function readyLive() {
  const store = await disk();
  store.hydrateRoomsFromDisk();
  try {
    const live = await import("./live.server");
    await live.hydrateRoomsFromPostgres();
  } catch {
    /* database may be unavailable in isolated engine tests */
  }
  return store;
}

let persistChain = Promise.resolve();

export async function persistLive(store: Awaited<ReturnType<typeof disk>>) {
  const run = persistChain.then(async () => {
    store.persistRoomsToDisk();
    try {
      const live = await import("./live.server");
      await live.persistRoomsToPostgres();
    } catch {
      /* keep disk persist if database is down */
    }
  });
  persistChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function openHttpRoom(kind: RoomKind, payload: Record<string, JsonValue>, ownerUserId: string | null) {
  const store = await readyLive();
  const room = createRoom(kind, payload, ownerUserId);
  await persistLive(store);
  return { ok: true as const, code: room.code, teacherToken: room.teacherToken, room: publicRoom(room) };
}

export async function joinHttpRoom(code: string, name: string, studentId?: string) {
  const store = await readyLive();
  const result = joinStudent(code, name, studentId);
  if (result.ok) await persistLive(store);
  return result;
}

export async function pollHttpRoom(code: string) {
  await readyLive();
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  return { ok: true as const, room: publicRoom(room) };
}
