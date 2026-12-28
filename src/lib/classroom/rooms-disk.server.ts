import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  exportRooms,
  hashTeacherToken,
  importRooms,
  ROOM_IDLE_MS,
  ROOM_MAX_AGE_MS,
  nowMs,
  type Room,
} from "./rooms";

function filePath() {
  return process.env.EDUARS_ROOMS_FILE || join(process.cwd(), ".data", "live-rooms.json");
}

let hydrated = false;

export function roomsFilePath() {
  return filePath();
}

export function hydrateRoomsFromDisk() {
  if (hydrated) return;
  hydrated = true;
  const path = filePath();
  if (!existsSync(path)) return;
  try {
    const raw = JSON.parse(readFileSync(path, "utf8")) as { rooms?: Room[] };
    const now = nowMs();
    const live = (raw.rooms ?? [])
      .filter((room) => now - room.createdAt <= ROOM_MAX_AGE_MS && now - room.lastActivity <= ROOM_IDLE_MS)
      .map((room) => ({
        ...room,
        teacherTokenHash: room.teacherTokenHash || (room.teacherToken ? hashTeacherToken(room.teacherToken) : ""),
        teacherToken: "",
      }));
    importRooms(live);
  } catch {
    /* corrupt or unreadable store: start empty rather than crash the lesson */
  }
}

export function persistRoomsToDisk() {
  const path = filePath();
  mkdirSync(dirname(path), { recursive: true });
  const sanitized = exportRooms().map((room) => ({
    ...room,
    teacherTokenHash: room.teacherTokenHash || (room.teacherToken ? hashTeacherToken(room.teacherToken) : ""),
    teacherToken: "",
  }));
  writeFileSync(path, JSON.stringify({ savedAt: nowMs(), rooms: sanitized }));
}

export function __resetHydrationForTests() {
  hydrated = false;
}
