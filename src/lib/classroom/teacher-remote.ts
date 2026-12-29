import { uid } from "./id";
import {
  blankBoard,
  type BoardRecord,
  type BoardWidget,
  type ClassroomState,
} from "./storage";

export const REMOTE_COMMANDS = [
  "board.nextPage",
  "board.prevPage",
  "timer.start",
  "timer.pause",
  "timer.reset",
  "traffic.set",
  "dice.roll",
  "wheel.spin",
] as const;

export type RemoteCommandType = (typeof REMOTE_COMMANDS)[number];

export type RemoteCommand = {
  type: RemoteCommandType;
  level?: "quiet" | "whisper" | "talk";
};

export type RemoteView = {
  boardTitle: string | null;
  page: number;
  pageCount: number;
  timerMs: number | null;
  timerRunning: boolean;
  traffic: string | null;
  dice: number[] | null;
  wheelPick: string | null;
};

export class InvalidRemoteCommandError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.name = "InvalidRemoteCommandError";
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseRemoteCommand(input: unknown): RemoteCommand {
  if (!isRecord(input)) throw new InvalidRemoteCommandError("command-not-object");
  if (typeof input.type !== "string" || !input.type.trim()) throw new InvalidRemoteCommandError("command-type-required");
  if (!(REMOTE_COMMANDS as readonly string[]).includes(input.type)) throw new InvalidRemoteCommandError("command-type-unknown");
  const type = input.type as RemoteCommandType;
  if (type === "traffic.set") {
    if (input.level !== "quiet" && input.level !== "whisper" && input.level !== "talk") {
      throw new InvalidRemoteCommandError("traffic-level");
    }
    return { type, level: input.level };
  }
  return { type };
}

function activeBoard(state: ClassroomState): BoardRecord {
  const existing = state.boards.find((board) => board.id === state.activeBoardId) ?? state.boards[0];
  if (existing) return existing;
  return blankBoard("Tavle");
}

function ensureBoard(state: ClassroomState): { state: ClassroomState; board: BoardRecord } {
  const board = activeBoard(state);
  if (state.boards.some((item) => item.id === board.id)) {
    return { state: { ...state, activeBoardId: board.id }, board };
  }
  return {
    state: { ...state, boards: [...state.boards, board], activeBoardId: board.id },
    board,
  };
}

function ensureWidget(board: BoardRecord, type: BoardWidget["type"], data: Record<string, unknown>): BoardRecord {
  const pageIndex = Math.max(0, Math.min(board.active, board.pages.length - 1));
  const page = board.pages[pageIndex] ?? { id: uid("page"), widgets: [], background: "chalk" };
  if (page.widgets.some((widget) => widget.type === type)) {
    return { ...board, active: pageIndex, pages: board.pages.map((item, index) => (index === pageIndex ? page : item)) };
  }
  const widget: BoardWidget = {
    id: uid("wid"),
    type,
    x: 40,
    y: 40,
    w: type === "timer" ? 400 : 340,
    h: type === "timer" ? 240 : 240,
    z: page.widgets.length + 1,
    data,
  };
  const nextPage = { ...page, widgets: [...page.widgets, widget] };
  const pages = board.pages.length ? board.pages.map((item, index) => (index === pageIndex ? nextPage : item)) : [nextPage];
  return { ...board, active: pageIndex, pages };
}

function patchWidget(board: BoardRecord, type: BoardWidget["type"], data: Record<string, unknown>): BoardRecord {
  const withWidget = ensureWidget(board, type, data);
  const pageIndex = withWidget.active;
  return {
    ...withWidget,
    pages: withWidget.pages.map((page, index) =>
      index === pageIndex
        ? {
            ...page,
            widgets: page.widgets.map((widget) => (widget.type === type ? { ...widget, data: { ...widget.data, ...data } } : widget)),
          }
        : page,
    ),
  };
}

function replaceBoard(state: ClassroomState, board: BoardRecord): ClassroomState {
  return {
    ...state,
    activeBoardId: board.id,
    boards: state.boards.some((item) => item.id === board.id)
      ? state.boards.map((item) => (item.id === board.id ? board : item))
      : [...state.boards, board],
  };
}

function presentStudents(state: ClassroomState) {
  const cls = state.classes.find((item) => item.id === state.activeClassId) ?? state.classes[0];
  if (!cls) return { classId: null as string | null, students: [] as Array<{ id: string; name: string }> };
  const absent = new Set(state.absent[cls.id] ?? []);
  return { classId: cls.id, students: cls.students.filter((student) => !absent.has(student.id)) };
}

export function applyRemoteCommand(state: ClassroomState, command: RemoteCommand): ClassroomState {
  const prepared = ensureBoard(state);
  let board = prepared.board;
  let next = prepared.state;

  if (command.type === "board.nextPage" || command.type === "board.prevPage") {
    const count = Math.max(1, board.pages.length);
    const delta = command.type === "board.nextPage" ? 1 : -1;
    board = { ...board, active: (board.active + delta + count) % count };
    return replaceBoard(next, board);
  }

  if (command.type === "timer.start" || command.type === "timer.pause" || command.type === "timer.reset") {
    board = ensureWidget(board, "timer", { ms: 5 * 60000, endsAt: null });
    const page = board.pages[board.active];
    const timer = page?.widgets.find((widget) => widget.type === "timer");
    const remain = timer?.data.endsAt
      ? Math.max(0, Number(timer.data.endsAt) - Date.now())
      : Number(timer?.data.ms ?? 5 * 60000);
    if (command.type === "timer.start") board = patchWidget(board, "timer", { ms: remain, endsAt: Date.now() + remain });
    if (command.type === "timer.pause") board = patchWidget(board, "timer", { ms: remain, endsAt: null });
    if (command.type === "timer.reset") board = patchWidget(board, "timer", { ms: 5 * 60000, endsAt: null });
    return replaceBoard(next, board);
  }

  if (command.type === "traffic.set") {
    board = patchWidget(board, "traffic", { level: command.level ?? "quiet" });
    return replaceBoard(next, board);
  }

  if (command.type === "dice.roll") {
    board = ensureWidget(board, "dice", { faces: [1, 1] });
    const page = board.pages[board.active];
    const dice = page?.widgets.find((widget) => widget.type === "dice");
    const faces = Array.isArray(dice?.data.faces) ? (dice?.data.faces as number[]) : [1, 1];
    board = patchWidget(board, "dice", { faces: faces.map(() => 1 + Math.floor(Math.random() * 6)) });
    return replaceBoard(next, board);
  }

  const roster = presentStudents(next);
  if (!roster.classId || !roster.students.length) throw new InvalidRemoteCommandError("wheel-empty");
  const drawn = new Set(next.wheelDrawn?.[roster.classId] ?? []);
  const remaining = roster.students.filter((student) => !drawn.has(student.id));
  const pool = remaining.length ? remaining : roster.students;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const nextDrawn = drawn.has(pick.id) ? [...drawn] : [...drawn, pick.id];
  return {
    ...next,
    wheelDrawn: { ...(next.wheelDrawn ?? {}), [roster.classId]: nextDrawn },
    wheelPick: { ...(next.wheelPick ?? {}), [roster.classId]: pick.id },
  };
}

export function remoteView(state: ClassroomState): RemoteView {
  const board = state.boards.find((item) => item.id === state.activeBoardId) ?? state.boards[0] ?? null;
  const page = board?.pages[board.active] ?? null;
  const timer = page?.widgets.find((widget) => widget.type === "timer");
  const traffic = page?.widgets.find((widget) => widget.type === "traffic");
  const dice = page?.widgets.find((widget) => widget.type === "dice");
  const classId = state.activeClassId ?? state.classes[0]?.id ?? null;
  const pickId = classId ? state.wheelPick?.[classId] ?? null : null;
  const pickName = pickId ? state.classes.flatMap((cls) => cls.students).find((student) => student.id === pickId)?.name ?? null : null;
  const endsAt = typeof timer?.data.endsAt === "number" ? timer.data.endsAt : null;
  const remain = endsAt ? Math.max(0, endsAt - Date.now()) : typeof timer?.data.ms === "number" ? timer.data.ms : null;
  return {
    boardTitle: board?.title ?? null,
    page: board ? board.active + 1 : 0,
    pageCount: board?.pages.length ?? 0,
    timerMs: remain,
    timerRunning: Boolean(endsAt),
    traffic: traffic ? String(traffic.data.level ?? "quiet") : null,
    dice: Array.isArray(dice?.data.faces) ? (dice?.data.faces as number[]) : null,
    wheelPick: pickName,
  };
}
