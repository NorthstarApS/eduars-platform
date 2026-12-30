import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { roomCode, uid } from "./id";

export function hashTeacherToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateTeacherToken(): string {
  return `teach_${randomBytes(24).toString("base64url")}`;
}

export function allTeacherTokenHashes(
  room: Pick<Room, "teacherToken" | "teacherTokenHash" | "teacherTokenHashes">,
): string[] {
  const list: string[] = [];
  if (Array.isArray(room.teacherTokenHashes)) {
    for (const h of room.teacherTokenHashes) {
      if (h && !list.includes(h)) list.push(h);
    }
  }
  const primary = room.teacherTokenHash || (room.teacherToken ? hashTeacherToken(room.teacherToken) : "");
  if (primary && !list.includes(primary)) list.push(primary);
  return list;
}

export function verifyTeacherToken(
  room: Pick<Room, "teacherToken" | "teacherTokenHash" | "teacherTokenHashes">,
  token: string,
): boolean {
  if (!token) return false;
  const expectedList = allTeacherTokenHashes(room);
  if (expectedList.length === 0) return false;
  const actual = hashTeacherToken(token);
  const b = Buffer.from(actual, "utf8");
  return expectedList.some((expected) => {
    const a = Buffer.from(expected, "utf8");
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export function issueTeacherToken(room: Room, maxTokens = 5): string {
  const next = generateTeacherToken();
  const nextHash = hashTeacherToken(next);
  const merged = [...allTeacherTokenHashes(room).filter((h) => h !== nextHash), nextHash].slice(-maxTokens);
  room.teacherToken = next;
  room.teacherTokenHash = nextHash;
  room.teacherTokenHashes = merged;
  touch(room);
  return next;
}

export function rotateTeacherToken(room: Room): string {
  const next = generateTeacherToken();
  const nextHash = hashTeacherToken(next);
  room.teacherToken = next;
  room.teacherTokenHash = nextHash;
  room.teacherTokenHashes = [nextHash];
  touch(room);
  return next;
}

export type RoomKind = "quiz" | "wall" | "typing" | "video" | "lesson" | "poll" | "cloud" | "exit";

export type RoomStudent = {
  id: string;
  name: string;
  joinedAt: number;
  connected?: boolean;
  lastSeenAt?: number;
  presence?: boolean;
};

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type RoomEvent = { at: number; type: string; body: Record<string, JsonValue>; uid?: string };

export type Room = {
  code: string;
  kind: RoomKind;
  createdAt: number;
  lastActivity: number;
  teacherToken: string;
  teacherTokenHash: string;
  teacherTokenHashes?: string[];
  ownerUserId: string | null;
  payload: Record<string, JsonValue>;
  students: RoomStudent[];
  events: RoomEvent[];
};

const rooms = new Map<string, Room>();

export const ROOM_MAX_AGE_MS = 1000 * 60 * 180;
export const ROOM_IDLE_MS = 1000 * 60 * 30;
/** Browser students that send heartbeats are marked disconnected after this silence. */
export const PRESENCE_TIMEOUT_MS = 10_000;

export function nowMs() {
  return Date.now();
}

function gc(now = nowMs()) {
  for (const [code, room] of rooms) {
    if (now - room.createdAt > ROOM_MAX_AGE_MS || now - room.lastActivity > ROOM_IDLE_MS) {
      rooms.delete(code);
    }
  }
}

function touch(room: Room, now = nowMs()) {
  room.lastActivity = now;
}

export function putRoom(room: Room) {
  gc();
  rooms.set(room.code, room);
}

export function getRoom(code: string): Room | undefined {
  gc();
  const room = rooms.get(code.toUpperCase());
  if (!room) return undefined;
  const now = nowMs();
  if (now - room.createdAt > ROOM_MAX_AGE_MS || now - room.lastActivity > ROOM_IDLE_MS) {
    rooms.delete(room.code);
    return undefined;
  }
  expireStalePresence(room, now);
  return room;
}

export function mutateRoom(code: string, fn: (room: Room) => void): Room | undefined {
  const room = getRoom(code);
  if (!room) return undefined;
  fn(room);
  touch(room);
  rooms.set(room.code, room);
  return room;
}

export function createRoom(kind: RoomKind, payload: Record<string, JsonValue> = {}, ownerUserId: string | null = null): Room {
  gc();
  let code = roomCode(6);
  while (rooms.has(code)) code = roomCode(6);
  const now = nowMs();
  const room: Room = {
    code,
    kind,
    createdAt: now,
    lastActivity: now,
    teacherToken: (() => { const t = generateTeacherToken(); return t; })(),
    teacherTokenHash: "",
    ownerUserId,
    payload,
    students: [],
    events: [],
  };
  room.teacherTokenHash = hashTeacherToken(room.teacherToken);
  room.teacherTokenHashes = [room.teacherTokenHash];
  rooms.set(code, room);
  return room;
}

export function joinStudent(code: string, name: string, studentId?: string) {
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  const trimmed = name.trim().slice(0, 40);
  if (!trimmed) return { ok: false as const, error: "need-name" as const };
  const reconnect = (existing: RoomStudent) => {
    existing.name = trimmed;
    existing.connected = true;
    existing.joinedAt = nowMs();
    existing.lastSeenAt = existing.joinedAt;
    // Counts as active again from the first heartbeat of the new page.
    existing.presence = undefined;
    room.events.push({ at: nowMs(), type: "reconnect", body: { id: existing.id, name: existing.name } });
    trimEvents(room);
    touch(room);
    return { ok: true as const, student: existing, room: publicRoom(room) };
  };
  if (studentId) {
    const existing = room.students.find((s) => s.id === studentId);
    if (existing) return reconnect(existing);
  }
  // A student who comes back by name continues as before. If that student is still active on another device,
  // this is a classmate with the same first name, who must not take over the answers.
  const sameName = room.students.filter((s) => s.name === trimmed || (s.name.startsWith(`${trimmed} (`) && /^ \(\d+\)$/.test(s.name.slice(trimmed.length))));
  const returning = sameName.filter((s) => s.connected === false || s.presence !== true).at(-1);
  if (returning) {
    const keep = returning.name;
    const result = reconnect(returning);
    returning.name = keep;
    return result;
  }
  let unique = trimmed;
  for (let n = 2; room.students.some((s) => s.name === unique); n++) unique = `${trimmed.slice(0, 34)} (${n})`;
  const joinedAt = nowMs();
  // The id is always ours. It works as the student's key, and ids are unique across rooms in the database.
  const student: RoomStudent = { id: uid("el"), name: unique, joinedAt, lastSeenAt: joinedAt, connected: true };
  room.students.push(student);
  room.events.push({ at: nowMs(), type: "join", body: { id: student.id, name: student.name } });
  trimEvents(room);
  touch(room);
  return { ok: true as const, student, room: publicRoom(room) };
}

export function joinManyStudents(code: string, names: string[]) {
  const joined = [];
  for (const name of names) {
    const result = joinStudent(code, name);
    if (result.ok) joined.push(result.student);
  }
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  return { ok: true as const, students: joined, room: publicRoom(room) };
}

export function leaveStudent(code: string, studentId: string) {
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  if (!studentId) return { ok: false as const, error: "not-joined" as const };
  const student = room.students.find((s) => s.id === studentId);
  if (!student) return { ok: false as const, error: "not-joined" as const };
  markDisconnected(room, student, "leave");
  touch(room);
  return { ok: true as const, student, room: publicRoom(room) };
}

export function heartbeatStudent(code: string, studentId: string) {
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  if (!studentId) return { ok: false as const, error: "not-joined" as const };
  const student = room.students.find((s) => s.id === studentId);
  if (!student) return { ok: false as const, error: "not-joined" as const };
  const wasDisconnected = student.connected === false;
  const now = nowMs();
  student.presence = true;
  student.lastSeenAt = now;
  student.connected = true;
  if (wasDisconnected) {
    room.events.push({ at: now, type: "reconnect", body: { id: student.id, name: student.name } });
    trimEvents(room);
  }
  touch(room, now);
  return { ok: true as const, student, room: publicRoom(room) };
}

export function expireStalePresence(room: Room, now = nowMs()) {
  let changed = false;
  for (const student of room.students) {
    if (student.presence !== true) continue;
    if (student.connected === false) continue;
    const lastSeen = student.lastSeenAt ?? student.joinedAt;
    if (now - lastSeen > PRESENCE_TIMEOUT_MS) {
      markDisconnected(room, student, "timeout");
      changed = true;
    }
  }
  return changed;
}

function markDisconnected(room: Room, student: RoomStudent, reason: "leave" | "timeout") {
  if (student.connected === false) return;
  student.connected = false;
  room.events.push({
    at: nowMs(),
    type: "leave",
    body: { id: student.id, name: student.name, reason },
  });
  trimEvents(room);
}

function asNonNegInt(value: JsonValue | undefined): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return null;
}

export function validateLiveEvent(type: string, body: Record<string, JsonValue>) {
  if (type === "answer") {
    const option = asNonNegInt(body.option ?? body.choice);
    const qIndex = asNonNegInt(body.qIndex ?? body.q ?? 0);
    if (option == null || qIndex == null) return { ok: false as const, error: "invalid-event" as const };
    return { ok: true as const, body: { ...body, option, qIndex } };
  }
  if (type === "vote") {
    const option = asNonNegInt(body.option);
    if (option == null) return { ok: false as const, error: "invalid-event" as const };
    return { ok: true as const, body: { ...body, option } };
  }
  if (type === "note" || type === "word" || type === "exit") {
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 500) return { ok: false as const, error: "invalid-event" as const };
    return { ok: true as const, body: { ...body, text } };
  }
  if (type === "progress") {
    const pct = Number(body.pct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 1) return { ok: false as const, error: "invalid-event" as const };
    const next: Record<string, JsonValue> = { ...body, pct };
    if (body.wpm != null) {
      const wpm = Number(body.wpm);
      if (!Number.isFinite(wpm) || wpm < 0) return { ok: false as const, error: "invalid-event" as const };
      next.wpm = wpm;
    }
    if (body.acc != null) {
      const acc = Number(body.acc);
      if (!Number.isFinite(acc) || acc < 0 || acc > 1) return { ok: false as const, error: "invalid-event" as const };
      next.acc = acc;
    }
    return { ok: true as const, body: next };
  }
  return { ok: false as const, error: "invalid-event" as const };
}

export function postEvent(code: string, type: string, body: Record<string, JsonValue>, studentId?: string) {
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  if (studentId && !room.students.some((s) => s.id === studentId)) {
    return { ok: false as const, error: "not-joined" as const };
  }
  const checked = validateLiveEvent(type, body);
  if (!checked.ok) return checked;
  const clean = checked.body;
  if (studentId) {
    const student = room.students.find((s) => s.id === studentId);
    if (student?.presence === true) {
      student.lastSeenAt = nowMs();
      student.connected = true;
    }
  }
  if (type === "vote") {
    if (!studentId) return { ok: false as const, error: "not-joined" as const };
    const option = Number(clean.option);
    const pollOptions = Array.isArray(room.payload.options) ? room.payload.options : [];
    if (pollOptions.length && (option < 0 || option >= pollOptions.length)) {
      return { ok: false as const, error: "invalid-event" as const };
    }
    if (room.events.some((event) => event.type === "vote" && event.body.studentId === studentId)) {
      return { ok: false as const, error: "already-voted" as const };
    }
  }
  const event: RoomEvent = { at: nowMs(), type, body: studentId ? { ...clean, studentId } : clean };
  const key = replaceKey(event);
  if (key) room.events = room.events.filter((old) => replaceKey(old) !== key);
  room.events.push(event);
  trimEvents(room);
  touch(room);
  return { ok: true as const, room: publicRoom(room) };
}

export function simulateClassAnswers(code: string) {
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  const activity = room.kind === "lesson" ? String(room.payload.activity ?? "wait") : room.kind;
  const targets = room.students.filter((student) => student.name.startsWith("Elev "));
  const events: Array<{ type: string; studentId: string; body: Record<string, JsonValue> }> = [];
  targets.forEach((student, index) => {
    if (activity === "quiz") {
      events.push({ type: "answer", studentId: student.id, body: { option: index % 4, qIndex: Number(room.payload.qIndex ?? 0) } });
    } else if (activity === "typing") {
      events.push({
        type: "progress",
        studentId: student.id,
        body: { pct: 1, wpm: 20, acc: 1, done: true, text: `${student.name} har skrevet teksten.` },
      });
    } else if (activity === "exit") {
      events.push({ type: "exit", studentId: student.id, body: { text: `${student.name} har forstået opgaven.`, author: student.name } });
    } else if (activity === "poll") {
      events.push({ type: "vote", studentId: student.id, body: { option: index % 2 } });
    } else if (activity === "cloud") {
      events.push({ type: "word", studentId: student.id, body: { text: "sammen" } });
    } else if (activity === "wall") {
      events.push({
        type: "note",
        studentId: student.id,
        body: { id: `${student.id}-note`, text: `${student.name} er med`, color: "#fde68a", author: student.name },
      });
    }
  });
  const posted = postManyEvents(code, events);
  if (!posted.ok) return posted;
  return { ...posted, activity };
}

export function postManyEvents(code: string, events: Array<{ type: string; body: Record<string, JsonValue>; studentId?: string }>) {
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  let accepted = 0;
  for (const event of events) {
    if (event.studentId && !room.students.some((s) => s.id === event.studentId)) continue;
    const posted = postEvent(code, event.type, event.body, event.studentId);
    if (posted.ok) accepted += 1;
  }
  trimEvents(room);
  touch(room);
  return { ok: true as const, accepted, room: publicRoom(room) };
}

export function setPayload(code: string, payload: Record<string, JsonValue>, teacherToken: string) {
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  if (!verifyTeacherToken(room, teacherToken)) return { ok: false as const, error: "forbidden" as const };
  room.payload = payload;
  touch(room);
  return { ok: true as const, room: publicRoom(room) };
}

export function closeOwnerRoomCodes(kind: RoomKind, ownerUserId: string): string[] {
  if (!ownerUserId) return [];
  const closed: string[] = [];
  for (const room of [...rooms.values()]) {
    if (room.kind === kind && room.ownerUserId === ownerUserId) {
      rooms.delete(room.code);
      closed.push(room.code);
    }
  }
  return closed;
}

export function closeOwnerRooms(kind: RoomKind, ownerUserId: string) {
  return closeOwnerRoomCodes(kind, ownerUserId).length;
}

export function closeRoom(code: string, teacherToken: string) {
  const room = getRoom(code);
  if (!room) return { ok: false as const, error: "missing" as const };
  if (!verifyTeacherToken(room, teacherToken)) return { ok: false as const, error: "forbidden" as const };
  rooms.delete(room.code);
  return { ok: true as const };
}

/** Room for a full lesson: 35 students, 20 questions and several activities. */
export const MAX_ROOM_EVENTS = 1500;
const PRESENCE_EVENTS = new Set(["join", "leave", "reconnect"]);

/** Only the latest vote, answer per question and typing progress count for a student. */
function replaceKey(event: RoomEvent): string | null {
  const studentId = event.body.studentId;
  if (!studentId) return null;
  if (event.type === "vote" || event.type === "progress") return `${event.type}:${studentId}`;
  if (event.type === "answer") return `answer:${studentId}:${Number(event.body.qIndex ?? event.body.q ?? 0)}`;
  return null;
}

/** Drops replaced events and, when there are still too many, notes about coming and going before any answer. */
export function compactEvents(events: RoomEvent[]): RoomEvent[] {
  const seen = new Set<string>();
  const kept: RoomEvent[] = [];
  for (let i = events.length - 1; i >= 0; i--) {
    const key = replaceKey(events[i]);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    kept.push(events[i]);
  }
  kept.reverse();
  let extra = kept.length - MAX_ROOM_EVENTS;
  if (extra <= 0) return kept;
  const trimmed = kept.filter((event) => !(extra > 0 && PRESENCE_EVENTS.has(event.type) && extra-- > 0));
  return trimmed.slice(-MAX_ROOM_EVENTS);
}

function trimEvents(room: Room) {
  if (room.events.length > MAX_ROOM_EVENTS) room.events = compactEvents(room.events);
}

/** The whole room. Only for the teacher who owns it. */
export function publicRoom(room: Room) {
  expireStalePresence(room);
  return {
    code: room.code,
    kind: room.kind,
    payload: room.payload,
    students: room.students.map((s) => ({ id: s.id, name: s.name, connected: s.connected !== false })),
    events: room.events.slice(-MAX_ROOM_EVENTS),
    createdAt: room.createdAt,
    lastActivity: room.lastActivity,
  };
}

export type PublicRoom = ReturnType<typeof publicRoom>;

/**
 * What one student may see: the activity and their own answers. Classmates' names, answers and exit tickets, the
 * right answers and the coming questions stay with the teacher.
 */
export function studentRoom(room: Room, studentId?: string): PublicRoom {
  const full = publicRoom(room);
  const payload = { ...full.payload };
  if (Array.isArray(payload.questions)) {
    const current = Number(payload.qIndex ?? 0);
    payload.questions = payload.questions.map((question, index) => {
      if (!question || typeof question !== "object" || Array.isArray(question)) return null;
      if (index !== current) return { prompt: "", options: [] };
      const { correct: _correct, ...visible } = question;
      return visible;
    });
  }
  if (Array.isArray(payload.approvedNotes)) {
    payload.approvedNotes = payload.approvedNotes.map((note) => {
      if (!note || typeof note !== "object" || Array.isArray(note)) return note;
      const { author: _author, ...visible } = note;
      return visible;
    });
  }
  return {
    ...full,
    payload,
    students: full.students.filter((student) => student.id === studentId),
    events: studentId ? full.events.filter((event) => event.body.studentId === studentId && event.type !== "note") : [],
  };
}

export type RoomView = { teacherToken?: string; studentId?: string };

/** The teacher's token gives the full room. Everybody else gets the student view. */
export function roomView(room: Room, view: RoomView) {
  const teacher = Boolean(view.teacherToken) && verifyTeacherToken(room, view.teacherToken ?? "");
  return { role: teacher ? ("teacher" as const) : ("student" as const), room: teacher ? publicRoom(room) : studentRoom(room, view.studentId) };
}

export function latestRoom(kind: RoomKind): Room | undefined {
  gc();
  return [...rooms.values()]
    .filter((room) => room.kind === kind)
    .sort((a, b) => b.lastActivity - a.lastActivity)[0];
}

export function roomByTeacherToken(token: string): Room | undefined {
  gc();
  if (!token) return undefined;
  return [...rooms.values()].find((room) => verifyTeacherToken(room, token));
}

export function latestRoomForOwner(kind: RoomKind, ownerUserId: string): Room | undefined {
  gc();
  if (!ownerUserId) return undefined;
  return [...rooms.values()]
    .filter((room) => room.kind === kind && room.ownerUserId === ownerUserId)
    .sort((a, b) => b.lastActivity - a.lastActivity)[0];
}

export function exportRooms(): Room[] {
  gc();
  return [...rooms.values()];
}

export function importRooms(list: Room[]) {
  rooms.clear();
  for (const room of list) {
    if (room?.code) rooms.set(room.code, { ...room, teacherTokenHash: room.teacherTokenHash || (room.teacherToken ? hashTeacherToken(room.teacherToken) : ""), ownerUserId: room.ownerUserId ?? null });
  }
}

/** Adds what is missing in memory. An answer that is not saved yet must not be replaced by the older one in a snapshot. */
function mergeEvents(existing: RoomEvent[], incoming: RoomEvent[]): RoomEvent[] {
  const uids = new Set(existing.map((event) => event.uid).filter(Boolean));
  const content = (event: RoomEvent) => `${event.at}:${event.type}:${JSON.stringify(event.body)}`;
  const contents = new Set(existing.map(content));
  const missing = incoming.filter((event) => !(event.uid && uids.has(event.uid)) && !contents.has(content(event)));
  if (!missing.length) return existing;
  return compactEvents([...missing, ...existing].sort((a, b) => a.at - b.at));
}

export function mergeRooms(list: Room[]) {
  for (const room of list) {
    if (!room?.code) continue;
    const existing = rooms.get(room.code);
    if (!existing) {
      rooms.set(room.code, { ...room, ownerUserId: room.ownerUserId ?? null });
      continue;
    }
    // A stale database or disk snapshot must not overwrite a newer in-memory change.
    const incomingNewer = room.lastActivity > existing.lastActivity;
    rooms.set(room.code, {
      ...existing,
      ...(incomingNewer ? room : {}),
      ownerUserId: (incomingNewer ? room.ownerUserId : existing.ownerUserId) ?? existing.ownerUserId ?? room.ownerUserId ?? null,
      teacherToken: existing.teacherToken || room.teacherToken,
      teacherTokenHash: incomingNewer
        ? room.teacherTokenHash || existing.teacherTokenHash
        : existing.teacherTokenHash || room.teacherTokenHash,
      teacherTokenHashes: [...new Set([...allTeacherTokenHashes(existing), ...allTeacherTokenHashes(room)])].slice(-5),
      payload: incomingNewer ? room.payload : existing.payload,
      lastActivity: Math.max(existing.lastActivity, room.lastActivity),
      events: mergeEvents(existing.events, room.events),
      // The memory knows who is connected right now. A snapshot does not.
      students: [...existing.students, ...room.students.filter((s) => !existing.students.some((known) => known.id === s.id))],
    });
  }
}

export function __resetRoomsForTests() {
  rooms.clear();
}

export function __roomCountForTests() {
  gc();
  return rooms.size;
}
