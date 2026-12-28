import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  exportRooms,
  getRoom,
  allTeacherTokenHashes,
  hashTeacherToken,
  importRooms,
  mergeRooms,
  ROOM_IDLE_MS,
  ROOM_MAX_AGE_MS,
  nowMs,
  type Room,
} from "./rooms";

function filePath() {
  return process.env.EDUARS_ROOMS_FILE || join(process.cwd(), ".data", "live-rooms.json");
}

function roomsDirPath() {
  return join(dirname(filePath()), "live-rooms");
}

function roomFilePath(code: string) {
  const safe = code.toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  return join(roomsDirPath(), `${safe}.json`);
}

function sanitizeRoom(room: Room): Room {
  return {
    ...room,
    teacherTokenHash: room.teacherTokenHash || (room.teacherToken ? hashTeacherToken(room.teacherToken) : ""),
    teacherTokenHashes: allTeacherTokenHashes(room),
    teacherToken: "",
  };
}

function writeJsonAtomic(target: string, data: unknown) {
  mkdirSync(dirname(target), { recursive: true });
  const tmp = `${target}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  writeFileSync(tmp, JSON.stringify(data));
  renameSync(tmp, target);
}

let hydrated = false;

export function roomsFilePath() {
  return filePath();
}

export function hydrateRoomsFromDisk() {
  if (hydrated) return;
  hydrated = true;
  const now = nowMs();
  const isLive = (room: Room) =>
    Boolean(room?.code) && now - room.createdAt <= ROOM_MAX_AGE_MS && now - room.lastActivity <= ROOM_IDLE_MS;

  const path = filePath();
  if (existsSync(path)) {
    try {
      const raw = JSON.parse(readFileSync(path, "utf8")) as { rooms?: Room[] };
      importRooms((raw.rooms ?? []).filter(isLive).map(sanitizeRoom));
    } catch {
      /* corrupt or unreadable legacy store: continue with per-room files */
    }
  }

  const dir = roomsDirPath();
  if (existsSync(dir)) {
    const perRoom: Room[] = [];
    try {
      for (const file of readdirSync(dir)) {
        if (!file.endsWith(".json")) continue;
        try {
          const parsed = JSON.parse(readFileSync(join(dir, file), "utf8")) as { room?: Room } | Room;
          const room = "room" in parsed && parsed.room ? parsed.room : (parsed as Room);
          if (isLive(room)) perRoom.push(sanitizeRoom(room));
        } catch {
          /* ignore single corrupt room file */
        }
      }
      if (perRoom.length) mergeRooms(perRoom);
    } catch {
      /* ignore directory read errors */
    }
  }
}

export function persistRoomToDisk(code: string) {
  const room = getRoom(code);
  if (!room) {
    removeRoomFromDisk(code);
    return;
  }
  writeJsonAtomic(roomFilePath(room.code), { savedAt: nowMs(), room: sanitizeRoom(room) });
}

export function removeRoomFromDisk(code: string) {
  try {
    rmSync(roomFilePath(code), { force: true });
  } catch {
    /* ignore missing file */
  }
}

export function persistRoomsToDisk() {
  writeJsonAtomic(filePath(), { savedAt: nowMs(), rooms: exportRooms().map(sanitizeRoom) });
}

export function __resetHydrationForTests() {
  hydrated = false;
}
