import { uid } from "./id";
import { setAsideUnsaved } from "./unsaved";
import type { GroupRule } from "./groups";
import type { NormalPageDoc, NormalPageRuleId, NormalPagesBook } from "./normalsider";
import type { ThemeId, UiLang, ModeId } from "./themes";

export type Student = { id: string; name: string };
export type ClassRecord = { id: string; name: string; students: Student[] };

export type ClassPollVote = { studentId: string; option: number; at: number };
export type ClassPoll = {
  question: string;
  options: string[];
  open: boolean;
  votes: ClassPollVote[];
};

export type ClassCloudWord = { id: string; studentId: string; text: string; at: number };
export type ClassCloud = {
  prompt: string;
  words: ClassCloudWord[];
  hidden: string[];
  removed: string[];
};

export type ClassExitAnswer = { id: string; studentId: string; author: string; text: string; at: number };
export type ClassExit = {
  prompt: string;
  answers: ClassExitAnswer[];
};

export type ClassSprintWriting = {
  id: string;
  studentId: string;
  author: string;
  text: string;
  pct: number;
  wpm: number;
  acc: number;
  at: number;
};
export type ClassSprint = {
  passageId: string;
  title: string;
  text: string;
  writings: ClassSprintWriting[];
};

export type ClassroomState = {
  version: 1;
  classes: ClassRecord[];
  activeClassId: string | null;
  theme: ThemeId;
  uiLang: UiLang;
  mode: ModeId;
  favorites: string[];
  absent: Record<string, string[]>;
  books: Record<string, Book[]>;
  bookGoal: Record<string, number>;
  seating: Record<string, SeatingState>;
  quizzes: QuizRecord[];
  boards: BoardRecord[];
  lessons: LessonRecord[];
  activeLessonId: string | null;
  weekPlan: Record<Weekday, string | null>;
  writing: WritingDraft;
  wallApproved: WallNote[];
  wallPending: WallNote[];
  wallRejected: WallNote[];
  classPoll: ClassPoll | null;
  classCloud: ClassCloud | null;
  classExit: ClassExit | null;
  classSprint: ClassSprint | null;
  groups: Record<string, string[][]>;
  groupRules: Record<string, GroupRule[]>;
  groupSettings: Record<string, GroupClassSettings>;
  stationPlans: Record<string, StationPlan>;
  dayPlans: Record<string, DayPlan>;
  teaching: TeachingState | null;
  numio: Record<string, unknown>;
  normalPagesText: string;
  normalPages: NormalPagesBook;
  brainFavs: string[];
  checklist: ChecklistItem[];
  trafficLevel: "quiet" | "whisper" | "talk";
  videoSetup: VideoSetup;
  subjectMaterials: Record<string, SubjectMaterial[]>;
  boardWidgetFavs?: BoardWidgetType[];
  boardWidgetRecent?: BoardWidgetType[];
  quizReports: QuizReport[];
  typingResults: TypingResult[];
  wheelDrawn: Record<string, string[]>;
  wheelPick?: Record<string, string | null>;
  activeBoardId: string | null;
  classTrash: ClassRecord[];
};

export type TypingResult = { name: string; wpm: number; acc: number };

export type SavedGroupComposition = {
  id: string;
  name: string;
  createdAt: number;
  groups: string[][];
};

export type StationPlan = {
  count: number;
  teamIds: string[][];
  teamNames: string[][];
  stationNames: string[];
  source: "groups" | "saved" | "manual";
  savedId: string | null;
  fingerprint: string;
  /** Times and the rotation in progress. Missing in older plans. */
  timing?: StationTiming;
};

export type StationTiming = {
  stationSec: number;
  transitionSec: number;
  startedAt: number | null;
  pausedMs: number;
  pauseMark: number | null;
  extraMs: number;
};

export type DayPlanBlock = { id: string; title: string; durationMs: number };

export type DayPlanRun = {
  startedAt: number | null;
  pausedMs: number;
  pauseMark: number | null;
};

export type DayPlan = {
  title: string;
  blocks: DayPlanBlock[];
  updatedAt: number;
  run: DayPlanRun | null;
};

export type GroupClassSettings = {
  mode: "size" | "count";
  size: number;
  count: number;
  locks: Record<string, number>;
  avoidRepeats: boolean;
  history: string[][][];
  saved: SavedGroupComposition[];
  previousPairs: string[];
  names?: string[];
};

export type ChecklistItem = { id: string; text: string; done: boolean };

export const SUBJECT_MATERIAL_ROOMS = ["dansk", "sprog", "historie", "naturfag", "geografi", "musik"] as const;
export type SubjectMaterialRoom = (typeof SUBJECT_MATERIAL_ROOMS)[number];

export type SubjectMaterial = {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  updatedAt: number;
};

export type VideoSetup = {
  link: string;
  title: string;
  before: string;
  after: string;
  pauses: { id: string; atSec: number; question: string }[];
  source: "youtube" | "file";
  fileName: string;
};

export const BOOK_STATUSES = ["available", "loaned", "returned"] as const;
export type BookStatus = (typeof BOOK_STATUSES)[number];

export type QuizReportAnswer = {
  studentId: string;
  studentName: string;
  qIndex: number;
  option: number;
  optionText: string;
  correct: boolean;
};

export type QuizReportQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correct: number;
};

export type QuizReport = {
  id: string;
  quizId: string;
  title: string;
  playedAt: number;
  questionCount: number;
  answerCount: number;
  questions?: QuizReportQuestion[];
  answers?: QuizReportAnswer[];
};

export type TeachingState = {
  status: "idle" | "prepared" | "live" | "paused" | "ended";
  lessonId: string | null;
  classId: string | null;
  stepIndex: number;
  timer: {
    kind: string;
    endsAt: number | null;
    remainMs: number;
    running: boolean;
    pausedAt: number | null;
  };
};

export const WEEKDAYS = ["man", "tir", "ons", "tor", "fre"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export type WritingDraft = {
  prompt: string;
  text: string;
  checks: { title: boolean; start: boolean; middle: boolean; end: boolean };
};

export type Book = {
  id: string;
  title: string;
  author: string;
  pages: number;
  color: string;
  month: string;
  reader: string;
  status: BookStatus;
  borrower: string;
};

export type Desk = { id: string; x: number; y: number; studentId: string | null };
export type SeatingLayout = { id: string; name: string; desks: Desk[] };
export type SeatingState = {
  cols: number;
  rows: number;
  desks: Desk[];
  lockedDeskIds?: string[];
  rules?: Array<{ a: string; b: string; kind: "together" | "apart" }>;
  layouts?: SeatingLayout[];
  activeLayoutId?: string | null;
};

export type QuizQuestion = {
  id: string;
  prompt: string;
  options: string[];
  correct: number;
  seconds: number;
};
export type QuizRecord = {
  id: string;
  title: string;
  questions: QuizQuestion[];
  template?: boolean;
};

export type BoardWidgetType =
  | "heading"
  | "text"
  | "checklist"
  | "timer"
  | "clock"
  | "image"
  | "file"
  | "video"
  | "traffic"
  | "noise"
  | "draw"
  | "dice"
  | "talk"
  | "numio"
  | "schedule";

export type BoardWidget = {
  id: string;
  type: BoardWidgetType;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  data: Record<string, unknown>;
};

export type BoardPage = { id: string; widgets: BoardWidget[]; background: string };
export type BoardRecord = { id: string; title: string; pages: BoardPage[]; active: number };

export type LessonStep = { id: string; toolId: string; title: string; minutes: number };
export type LessonRecord = { id: string; title: string; steps: LessonStep[] };

export type WallNote = {
  id: string;
  text: string;
  color: string;
  author: string;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
};

const KEY = "eduars.classroom.v1";

export function emptyState(lang: UiLang = "da"): ClassroomState {
  return {
    version: 1,
    classes: [],
    activeClassId: null,
    theme: "studio",
    uiLang: lang,
    mode: "studio",
    favorites: [],
    absent: {},
    books: {},
    bookGoal: {},
    seating: {},
    quizzes: starterQuizzes(),
    boards: [],
    lessons: [],
    activeLessonId: null,
    weekPlan: { man: null, tir: null, ons: null, tor: null, fre: null },
    writing: {
      prompt: "Skriv om en dag, hvor noget gik anderledes end planlagt.",
      text: "",
      checks: { title: false, start: false, middle: false, end: false },
    },
    wallApproved: [],
    wallPending: [],
    wallRejected: [],
    classPoll: null,
    classCloud: null,
    classExit: null,
    classSprint: null,
    groups: {},
    groupRules: {},
    groupSettings: {},
    stationPlans: {},
    dayPlans: {},
    teaching: null,
    numio: {},
    normalPagesText: "",
    normalPages: emptyNormalPages(),
    brainFavs: [],
    checklist: [],
    trafficLevel: "quiet",
    videoSetup: { link: "", title: "", before: "", after: "", pauses: [], source: "youtube", fileName: "" },
    subjectMaterials: emptySubjectMaterials(),
    boardWidgetFavs: [],
    boardWidgetRecent: [],
    quizReports: [],
    typingResults: [],
    wheelDrawn: {},
    wheelPick: {},
    activeBoardId: null,
    classTrash: [],
  };
}

export function guestHasWork(state: ClassroomState): boolean {
  return (
    state.classes.length > 0 ||
    state.lessons.length > 0 ||
    Boolean(state.normalPages?.docs.length) ||
    state.boards.some((board) => board.pages.some((page) => page.widgets.length > 0))
  );
}

export function isInventedStarterBoard(board: BoardRecord): boolean {
  if (board.title !== "Godmorgen") return false;
  return board.pages.some((page) => page.widgets.some((widget) => widget.data?.text === "Godmorgen, klassen!"));
}

export function stripInventedStarter(state: ClassroomState): ClassroomState {
  if (state.classes.length || state.lessons.length || state.normalPages?.docs.length) return state;
  const boards = state.boards.filter((board) => !isInventedStarterBoard(board));
  if (boards.length === state.boards.length) return state;
  return { ...state, boards, activeBoardId: boards[0]?.id ?? null };
}

export function blankBoard(title: string): BoardRecord {
  return {
    id: uid("board"),
    title,
    active: 0,
    pages: [{ id: uid("page"), widgets: [], background: "chalk" }],
  };
}

function mergeSubjectMaterials(
  account: Record<string, SubjectMaterial[]> | undefined,
  guest: Record<string, SubjectMaterial[]> | undefined,
): Record<string, SubjectMaterial[]> {
  const next = normalizeSubjectMaterials(account as Record<string, unknown> | undefined);
  const incoming = normalizeSubjectMaterials(guest as Record<string, unknown> | undefined);
  for (const room of SUBJECT_MATERIAL_ROOMS) {
    const seen = new Set(next[room].map((item) => item.id));
    for (const item of incoming[room]) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      next[room].push(item);
    }
  }
  return next;
}

function mergeBooks(
  account: Record<string, Book[]>,
  guest: Record<string, Book[]>,
  accountClassIds: Set<string>,
): Record<string, Book[]> {
  const next: Record<string, Book[]> = { ...account };
  for (const [classId, books] of Object.entries(guest ?? {})) {
    if (accountClassIds.has(classId) && next[classId]?.length) continue;
    if (!next[classId]?.length) next[classId] = books;
  }
  return next;
}

export function mergeGuestWorkspace(account: ClassroomState, guest: ClassroomState): ClassroomState {
  const classIds = new Set(account.classes.map((item) => item.id));
  const classes = [...account.classes, ...guest.classes.filter((item) => !classIds.has(item.id))];
  const lessonIds = new Set(account.lessons.map((item) => item.id));
  const lessons = [...account.lessons, ...guest.lessons.filter((item) => !lessonIds.has(item.id))];
  const boardIds = new Set(account.boards.map((item) => item.id));
  const guestBoards = guest.boards.filter((item) => !boardIds.has(item.id) && item.pages.some((page) => page.widgets.length > 0));
  const boards = [...account.boards, ...guestBoards];
  const docIds = new Set((account.normalPages?.docs ?? []).map((item) => item.id));
  const docs = [...(account.normalPages?.docs ?? []), ...(guest.normalPages?.docs ?? []).filter((item) => !docIds.has(item.id))];
  return normalizeClassroomState({
    ...account,
    classes,
    activeClassId: account.activeClassId ?? guest.activeClassId ?? classes[0]?.id ?? null,
    lessons,
    boards,
    activeBoardId: account.activeBoardId ?? boards[0]?.id ?? null,
    groups: { ...guest.groups, ...account.groups },
    groupRules: { ...guest.groupRules, ...account.groupRules },
    groupSettings: { ...guest.groupSettings, ...account.groupSettings },
    stationPlans: { ...(guest.stationPlans ?? {}), ...(account.stationPlans ?? {}) },
    dayPlans: { ...(guest.dayPlans ?? {}), ...(account.dayPlans ?? {}) },
    subjectMaterials: mergeSubjectMaterials(account.subjectMaterials, guest.subjectMaterials),
    books: mergeBooks(account.books, guest.books, classIds),
    normalPages: {
      ...(account.normalPages ?? emptyNormalPages()),
      docs,
      activeId: account.normalPages?.activeId ?? docs[0]?.id ?? null,
    },
  });
}

export function emptyGroupSettings(): GroupClassSettings {
  return {
    mode: "count",
    size: 4,
    count: 4,
    locks: {},
    avoidRepeats: false,
    history: [],
    saved: [],
    previousPairs: [],
    names: [],
  };
}

function asPositiveInt(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  const rounded = Math.round(n);
  return rounded >= 1 ? rounded : fallback;
}

/** Fill missing group fields without dropping previously saved compositions. */
export function normalizeGroupSettings(input: Partial<GroupClassSettings> | null | undefined): GroupClassSettings {
  const base = emptyGroupSettings();
  if (!input || typeof input !== "object") return base;
  const saved = Array.isArray(input.saved)
    ? input.saved.filter((item): item is SavedGroupComposition => Boolean(item && typeof item === "object" && typeof item.id === "string" && Array.isArray(item.groups)))
    : [];
  return {
    mode: input.mode === "size" ? "size" : "count",
    size: asPositiveInt(input.size, base.size),
    count: asPositiveInt(input.count, base.count),
    locks: input.locks && typeof input.locks === "object" && !Array.isArray(input.locks) ? input.locks : {},
    avoidRepeats: Boolean(input.avoidRepeats),
    history: Array.isArray(input.history) ? input.history : [],
    saved,
    previousPairs: Array.isArray(input.previousPairs) ? input.previousPairs.filter((pair) => typeof pair === "string") : [],
    names: Array.isArray(input.names) ? input.names.map((name) => (typeof name === "string" ? name : "")) : [],
  };
}

export function normalizeGroupSettingsMap(
  input: Record<string, Partial<GroupClassSettings> | GroupClassSettings> | null | undefined,
): Record<string, GroupClassSettings> {
  const next: Record<string, GroupClassSettings> = {};
  if (!input || typeof input !== "object") return next;
  for (const [classId, settings] of Object.entries(input)) {
    next[classId] = normalizeGroupSettings(settings);
  }
  return next;
}

function finiteStamp(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

function normalizeNormalPageDoc(doc: Partial<NormalPageDoc> | null | undefined): NormalPageDoc {
  const now = Date.now();
  return {
    id: typeof doc?.id === "string" && doc.id ? doc.id : uid("np"),
    title: typeof doc?.title === "string" ? doc.title : "",
    text: typeof doc?.text === "string" ? doc.text : "",
    createdAt: finiteStamp(doc?.createdAt, finiteStamp(doc?.updatedAt, now)),
    updatedAt: finiteStamp(doc?.updatedAt, finiteStamp(doc?.createdAt, now)),
    classId: typeof doc?.classId === "string" ? doc.classId : null,
  };
}

export function emptySubjectMaterials(): Record<string, SubjectMaterial[]> {
  return Object.fromEntries(SUBJECT_MATERIAL_ROOMS.map((room) => [room, []]));
}

export function isBookStatus(value: unknown): value is BookStatus {
  return value === "available" || value === "loaned" || value === "returned";
}

export function normalizeBook(book: Partial<Book> | null | undefined): Book | null {
  if (!book || typeof book !== "object") return null;
  if (typeof book.id !== "string" || !book.id) return null;
  if (typeof book.title !== "string") return null;
  const pages = typeof book.pages === "number" && Number.isFinite(book.pages) ? Math.max(0, book.pages) : 0;
  return {
    id: book.id,
    title: book.title,
    author: typeof book.author === "string" ? book.author : "",
    pages,
    color: typeof book.color === "string" ? book.color : "",
    month: typeof book.month === "string" ? book.month : "",
    reader: typeof book.reader === "string" ? book.reader : "",
    status: isBookStatus(book.status) ? book.status : "available",
    borrower: typeof book.borrower === "string" ? book.borrower : "",
  };
}

export function normalizeSubjectMaterials(
  input: Record<string, unknown> | null | undefined,
): Record<string, SubjectMaterial[]> {
  const next = emptySubjectMaterials();
  if (!input || typeof input !== "object" || Array.isArray(input)) return next;
  for (const room of SUBJECT_MATERIAL_ROOMS) {
    const list = input[room];
    if (!Array.isArray(list)) continue;
    next[room] = list
      .filter((item): item is Partial<SubjectMaterial> => Boolean(item && typeof item === "object"))
      .filter((item) => typeof item.id === "string" && item.id && typeof item.title === "string")
      .map((item) => ({
        id: item.id as string,
        title: item.title as string,
        body: typeof item.body === "string" ? item.body : "",
        createdAt: typeof item.createdAt === "number" && Number.isFinite(item.createdAt) ? item.createdAt : 0,
        updatedAt: typeof item.updatedAt === "number" && Number.isFinite(item.updatedAt) ? item.updatedAt : 0,
      }));
  }
  return next;
}

export function emptyNormalPages(): NormalPagesBook {
  return {
    docs: [],
    activeId: null,
    ruleId: "da-2400-chars",
    customLength: 2400,
    customUnit: "chars-with-spaces",
    trash: [],
  };
}

function starterQuizzes(): QuizRecord[] {
  return [
    {
      id: "tpl-natur",
      title: "På tur i naturen",
      template: true,
      questions: [
        {
          id: uid("q"),
          prompt: "Hvilket træ har agern?",
          options: ["Bøg", "Eg", "Birk", "Fyr"],
          correct: 1,
          seconds: 25,
        },
        {
          id: uid("q"),
          prompt: "Hvad kaldes vandet, når det falder som iskrystaller?",
          options: ["Hagl", "Dug", "Sne", "Regn"],
          correct: 2,
          seconds: 25,
        },
      ],
    },
    {
      id: "tpl-hovedregning",
      title: "Hovedregning i hverdagen",
      template: true,
      questions: [
        { id: uid("q"), prompt: "12 + 8 =", options: ["18", "20", "22", "19"], correct: 1, seconds: 20 },
        { id: uid("q"), prompt: "En femmer og to toere er", options: ["7 kr", "9 kr", "8 kr", "10 kr"], correct: 1, seconds: 20 },
      ],
    },
    {
      id: "tpl-dansk",
      title: "Leg med det danske sprog",
      template: true,
      questions: [
        {
          id: uid("q"),
          prompt: "Hvilket ord er et udsagnsord?",
          options: ["rød", "løber", "bord", "hun"],
          correct: 1,
          seconds: 25,
        },
        {
          id: uid("q"),
          prompt: "Hvilket bogstav mangler: smørrebrød har æ, ø og …",
          options: ["ä", "ü", "å", "ö"],
          correct: 2,
          seconds: 25,
        },
      ],
    },
    {
      id: "tpl-laering",
      title: "Hvordan lærer vi bedst?",
      template: true,
      questions: [
        {
          id: uid("q"),
          prompt: "Hvad hjælper ofte hukommelsen?",
          options: ["Kun at læse én gang", "At forklare det til en anden", "At skynde sig", "At springe pauken over"],
          correct: 1,
          seconds: 30,
        },
      ],
    },
  ];
}

const OWNER_KEY = "eduars.classroom.owner";

export function classroomOwner(): string | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage.getItem(OWNER_KEY);
}

export function setClassroomOwner(owner: string | null) {
  if (typeof localStorage === "undefined") return;
  if (!owner) localStorage.removeItem(OWNER_KEY);
  else localStorage.setItem(OWNER_KEY, owner);
}

export function clearClassroomLocal() {
  if (typeof localStorage === "undefined") return;
  setAsideUnsaved();
  const pendingRaw = localStorage.getItem("eduars.guest.pending.v1");
  const classroomRaw = localStorage.getItem(KEY);
  const owner = localStorage.getItem(OWNER_KEY);
  localStorage.removeItem(KEY);
  localStorage.removeItem(OWNER_KEY);
  localStorage.removeItem("eduars.checklist");
  localStorage.removeItem("eduars.brain.fav");
  localStorage.removeItem("eduars.video");
  localStorage.removeItem("eduars.present.quiz");
  const drop: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && (key.startsWith("eduars.groups.") || key.startsWith("eduars.live."))) drop.push(key);
  }
  for (const key of drop) localStorage.removeItem(key);
  if (typeof sessionStorage !== "undefined") {
    const sessionDrop: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith("eduars.")) sessionDrop.push(key);
    }
    for (const key of sessionDrop) sessionStorage.removeItem(key);
  }
  if (pendingRaw) {
    localStorage.setItem("eduars.guest.pending.v1", pendingRaw);
    try {
      const pending = JSON.parse(pendingRaw) as { guest?: ClassroomState };
      if (pending.guest) {
        localStorage.setItem(KEY, JSON.stringify(pending.guest));
        localStorage.setItem(OWNER_KEY, "guest");
        return;
      }
    } catch {
      /* pending guest copy stays even if classroom restore fails */
    }
  } else if (owner === "guest" && classroomRaw) {
    localStorage.setItem(KEY, classroomRaw);
    localStorage.setItem(OWNER_KEY, "guest");
  }
}

export function normalizeClassPoll(value: unknown): ClassPoll | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Partial<ClassPoll>;
  const question = typeof raw.question === "string" ? raw.question.trim() : "";
  const options = Array.isArray(raw.options)
    ? raw.options.map((opt) => String(opt ?? "").trim()).filter(Boolean)
    : [];
  if (!question || options.length < 2) return null;
  const seen = new Set<string>();
  const votes: ClassPollVote[] = [];
  if (Array.isArray(raw.votes)) {
    for (const vote of raw.votes) {
      if (!vote || typeof vote !== "object") continue;
      const studentId = typeof vote.studentId === "string" ? vote.studentId.trim() : "";
      const option = Number(vote.option);
      if (!studentId || seen.has(studentId) || !Number.isInteger(option) || option < 0 || option >= options.length) continue;
      seen.add(studentId);
      votes.push({ studentId, option, at: Number.isFinite(vote.at) ? Number(vote.at) : 0 });
    }
  }
  return { question, options, open: raw.open !== false, votes };
}

export function normalizeCloudWord(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function uniqueCloudLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const item of value) {
    const label = normalizeCloudWord(item);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
  }
  return labels;
}

export function normalizeClassCloud(value: unknown): ClassCloud | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Partial<ClassCloud>;
  const prompt = typeof raw.prompt === "string" ? raw.prompt.trim() : "";
  const words: ClassCloudWord[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw.words)) {
    for (const word of raw.words) {
      if (!word || typeof word !== "object") continue;
      const text = typeof word.text === "string" ? word.text.trim() : "";
      const id = typeof word.id === "string" ? word.id.trim() : "";
      const studentId = typeof word.studentId === "string" ? word.studentId.trim() : "";
      if (!text || !id || seen.has(id)) continue;
      seen.add(id);
      words.push({
        id,
        studentId,
        text,
        at: Number.isFinite(word.at) ? Number(word.at) : 0,
      });
    }
  }
  const hidden = uniqueCloudLabels(raw.hidden);
  const removed = uniqueCloudLabels(raw.removed);
  if (!prompt && words.length === 0 && hidden.length === 0 && removed.length === 0) return null;
  return { prompt, words, hidden, removed };
}

export function normalizeClassExit(value: unknown): ClassExit | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Partial<ClassExit>;
  const prompt = typeof raw.prompt === "string" ? raw.prompt.trim() : "";
  const answers: ClassExitAnswer[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw.answers)) {
    for (const item of raw.answers) {
      if (!item || typeof item !== "object") continue;
      const text = typeof item.text === "string" ? item.text.trim() : "";
      const id = typeof item.id === "string" ? item.id.trim() : "";
      if (!text || !id || seen.has(id)) continue;
      seen.add(id);
      answers.push({
        id,
        studentId: typeof item.studentId === "string" ? item.studentId.trim() : "",
        author: typeof item.author === "string" ? item.author.trim() : "",
        text,
        at: Number.isFinite(item.at) ? Number(item.at) : 0,
      });
    }
  }
  if (!prompt && answers.length === 0) return null;
  return { prompt, answers };
}

function clamp01(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

function asFiniteInt(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.trunc(n);
}

export function normalizeQuizReportAnswers(value: unknown): QuizReportAnswer[] {
  if (!Array.isArray(value)) return [];
  const answers: QuizReportAnswer[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Partial<QuizReportAnswer> & { author?: unknown; name?: unknown };
    const studentId = typeof row.studentId === "string" ? row.studentId.trim() : "";
    const qIndex = asFiniteInt(row.qIndex);
    const option = asFiniteInt(row.option);
    if (!studentId || qIndex == null || qIndex < 0 || option == null || option < 0) continue;
    const key = `${studentId}:${qIndex}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const studentName =
      (typeof row.studentName === "string" && row.studentName.trim()) ||
      (typeof row.author === "string" && row.author.trim()) ||
      (typeof row.name === "string" && row.name.trim()) ||
      studentId;
    answers.push({
      studentId,
      studentName,
      qIndex,
      option,
      optionText: typeof row.optionText === "string" ? row.optionText : "",
      correct: row.correct === true,
    });
  }
  return answers;
}

export function normalizeQuizReportQuestions(value: unknown): QuizReportQuestion[] {
  if (!Array.isArray(value)) return [];
  const questions: QuizReportQuestion[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Partial<QuizReportQuestion>;
    const options = Array.isArray(row.options) ? row.options.map((opt) => (typeof opt === "string" ? opt : String(opt ?? ""))) : [];
    questions.push({
      id: typeof row.id === "string" && row.id.trim() ? row.id.trim() : `q-${questions.length}`,
      prompt: typeof row.prompt === "string" ? row.prompt : "",
      options,
      correct: asFiniteInt(row.correct) ?? 0,
    });
  }
  return questions;
}

export function normalizeQuizReports(value: unknown): QuizReport[] {
  if (!Array.isArray(value)) return [];
  const reports: QuizReport[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Partial<QuizReport> & { answers?: unknown; questions?: unknown };
    const id = typeof raw.id === "string" ? raw.id.trim() : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const questions = normalizeQuizReportQuestions(raw.questions);
    const answers = normalizeQuizReportAnswers(raw.answers);
    const questionCount = asFiniteInt(raw.questionCount);
    const answerCount = asFiniteInt(raw.answerCount);
    reports.push({
      id,
      quizId: typeof raw.quizId === "string" ? raw.quizId : "",
      title: typeof raw.title === "string" ? raw.title : "",
      playedAt: Number.isFinite(Number(raw.playedAt)) ? Number(raw.playedAt) : 0,
      questionCount: questionCount != null && questionCount >= 0 ? questionCount : questions.length,
      answerCount: answerCount != null && answerCount >= 0 ? answerCount : answers.length,
      questions,
      answers,
    });
  }
  return reports.slice(0, 30);
}

export function collectQuizReportAnswers(
  events: { type: string; body: Record<string, unknown> }[],
  students: { id: string; name: string }[],
  questions: { options: string[]; correct: number }[],
): QuizReportAnswer[] {
  const names = new Map(students.map((student) => [student.id, student.name]));
  const latest = new Map<string, { studentId: string; qIndex: number; option: number }>();
  for (const event of events) {
    if (event.type !== "answer") continue;
    const studentId = String(event.body.studentId ?? "").trim();
    if (!studentId) continue;
    const qIndex = asFiniteInt(event.body.qIndex ?? 0);
    const option = asFiniteInt(event.body.option);
    if (qIndex == null || qIndex < 0 || option == null || option < 0) continue;
    latest.set(`${studentId}:${qIndex}`, { studentId, qIndex, option });
  }
  const answers: QuizReportAnswer[] = [];
  for (const row of latest.values()) {
    const question = questions[row.qIndex];
    answers.push({
      studentId: row.studentId,
      studentName: names.get(row.studentId) || row.studentId,
      qIndex: row.qIndex,
      option: row.option,
      optionText: question?.options?.[row.option] ?? "",
      correct: Boolean(question) && row.option === question.correct,
    });
  }
  answers.sort((a, b) => a.qIndex - b.qIndex || a.studentName.localeCompare(b.studentName, "da"));
  return answers;
}

export function normalizeClassSprint(value: unknown): ClassSprint | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Partial<ClassSprint> & { writings?: unknown };
  const passageId = typeof raw.passageId === "string" ? raw.passageId.trim() : "";
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const text = typeof raw.text === "string" ? raw.text.trim() : "";
  const writings: ClassSprintWriting[] = [];
  const seen = new Set<string>();
  if (Array.isArray(raw.writings)) {
    for (const item of raw.writings) {
      if (!item || typeof item !== "object") continue;
      const row = item as Partial<ClassSprintWriting>;
      const writingText = typeof row.text === "string" ? row.text.trim() : "";
      const studentId = typeof row.studentId === "string" ? row.studentId.trim() : "";
      const id = typeof row.id === "string" && row.id.trim() ? row.id.trim() : studentId;
      if (!writingText || !id || seen.has(id) || seen.has(studentId)) continue;
      seen.add(id);
      if (studentId) seen.add(studentId);
      writings.push({
        id,
        studentId,
        author: typeof row.author === "string" ? row.author.trim() : "",
        text: writingText,
        pct: clamp01(row.pct),
        wpm: Number.isFinite(Number(row.wpm)) && Number(row.wpm) >= 0 ? Number(row.wpm) : 0,
        acc: clamp01(row.acc),
        at: Number.isFinite(Number(row.at)) ? Number(row.at) : 0,
      });
    }
  }
  if (!passageId && !title && !text && writings.length === 0) return null;
  return { passageId, title, text, writings };
}

export function normalizeClassroomState(parsed: Partial<ClassroomState> | ClassroomState, lang?: UiLang): ClassroomState {
  const uiLang = (parsed.uiLang ?? lang ?? "da") as UiLang;
  const base = emptyState(uiLang);
  const merged: ClassroomState = {
    ...base,
    ...parsed,
    version: 1,
    quizzes: parsed.quizzes?.length ? parsed.quizzes : base.quizzes,
    weekPlan: { ...base.weekPlan, ...(parsed.weekPlan ?? {}) },
    writing: { ...base.writing, ...(parsed.writing ?? {}), checks: { ...base.writing.checks, ...(parsed.writing?.checks ?? {}) } },
    groups: parsed.groups ?? {},
    groupRules: parsed.groupRules ?? {},
    groupSettings: normalizeGroupSettingsMap(parsed.groupSettings),
    stationPlans: parsed.stationPlans ?? {},
    dayPlans: parsed.dayPlans ?? {},
    teaching: parsed.teaching ?? null,
    numio: parsed.numio ?? {},
    normalPagesText: typeof parsed.normalPagesText === "string" ? parsed.normalPagesText : "",
    checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
    trafficLevel: parsed.trafficLevel === "whisper" || parsed.trafficLevel === "talk" ? parsed.trafficLevel : "quiet",
    brainFavs: Array.isArray(parsed.brainFavs) ? parsed.brainFavs : [],
    videoSetup: {
      ...base.videoSetup,
      ...(parsed.videoSetup ?? {}),
      pauses: parsed.videoSetup?.pauses ?? [],
    },
    subjectMaterials: normalizeSubjectMaterials(parsed.subjectMaterials as Record<string, unknown> | undefined),
    boardWidgetFavs: Array.isArray(parsed.boardWidgetFavs) ? parsed.boardWidgetFavs : [],
    boardWidgetRecent: Array.isArray(parsed.boardWidgetRecent) ? parsed.boardWidgetRecent : [],
    wallApproved: parsed.wallApproved ?? [],
    wallPending: parsed.wallPending ?? [],
    wallRejected: parsed.wallRejected ?? [],
    classPoll: normalizeClassPoll(parsed.classPoll),
    classCloud: normalizeClassCloud(parsed.classCloud),
    classExit: normalizeClassExit(parsed.classExit),
    classSprint: normalizeClassSprint(parsed.classSprint),
    quizReports: normalizeQuizReports(parsed.quizReports),
    typingResults: Array.isArray(parsed.typingResults) ? parsed.typingResults : [],
    wheelDrawn: parsed.wheelDrawn ?? {},
    wheelPick: parsed.wheelPick ?? {},
    activeBoardId: parsed.activeBoardId ?? parsed.boards?.[0]?.id ?? null,
    lessons: Array.isArray(parsed.lessons)
      ? parsed.lessons.map((lesson) => ({
          ...lesson,
          steps: Array.isArray(lesson.steps)
            ? lesson.steps.map((step) => ({
                ...step,
                toolId: typeof step.toolId === "string" && step.toolId.trim() ? step.toolId : "tavle",
                title: typeof step.title === "string" ? step.title : "",
                minutes: Number.isFinite(step.minutes) ? step.minutes : 5,
              }))
            : [],
        }))
      : base.lessons,
    boards: enlargeBoards(Array.isArray(parsed.boards) ? parsed.boards : []),
    classTrash: Array.isArray(parsed.classTrash) ? parsed.classTrash : [],
    normalPages: parsed.normalPages ?? emptyNormalPages(),
  };
  if (!parsed.normalPages) {
    const legacy = typeof parsed.normalPagesText === "string" ? parsed.normalPagesText : "";
    if (legacy) {
      const now = Date.now();
      const doc = {
        id: uid("np"),
        title: "Importeret tekst",
        text: legacy,
        createdAt: now,
        updatedAt: now,
        classId: parsed.activeClassId ?? null,
      };
      merged.normalPages = {
        ...emptyNormalPages(),
        docs: [doc],
        activeId: doc.id,
        ruleId: "legacy-1300-letters" as NormalPageRuleId,
      };
    }
  } else {
    merged.normalPages = {
      ...emptyNormalPages(),
      ...parsed.normalPages,
      docs: Array.isArray(parsed.normalPages.docs) ? parsed.normalPages.docs.map((doc) => normalizeNormalPageDoc(doc)) : [],
      trash: Array.isArray(parsed.normalPages.trash) ? parsed.normalPages.trash.map((doc) => normalizeNormalPageDoc(doc)) : [],
    };
  }
  const active = merged.normalPages.docs.find((doc) => doc.id === merged.normalPages.activeId) ?? merged.normalPages.docs[0];
  merged.normalPagesText = active?.text ?? merged.normalPagesText;
  const lessonIds = new Set(merged.lessons.map((lesson) => lesson.id));
  merged.weekPlan = {
    man: typeof merged.weekPlan.man === "string" && lessonIds.has(merged.weekPlan.man) ? merged.weekPlan.man : null,
    tir: typeof merged.weekPlan.tir === "string" && lessonIds.has(merged.weekPlan.tir) ? merged.weekPlan.tir : null,
    ons: typeof merged.weekPlan.ons === "string" && lessonIds.has(merged.weekPlan.ons) ? merged.weekPlan.ons : null,
    tor: typeof merged.weekPlan.tor === "string" && lessonIds.has(merged.weekPlan.tor) ? merged.weekPlan.tor : null,
    fre: typeof merged.weekPlan.fre === "string" && lessonIds.has(merged.weekPlan.fre) ? merged.weekPlan.fre : null,
  };
  merged.checklist = (Array.isArray(merged.checklist) ? merged.checklist : [])
    .filter((item) => item && typeof item.id === "string" && item.id && typeof item.text === "string")
    .map((item) => ({ id: item.id, text: item.text, done: Boolean(item.done) }));
  merged.brainFavs = (Array.isArray(merged.brainFavs) ? merged.brainFavs : []).filter((id) => typeof id === "string" && id);
  merged.videoSetup = {
    link: typeof merged.videoSetup?.link === "string" ? merged.videoSetup.link : "",
    title: typeof merged.videoSetup?.title === "string" ? merged.videoSetup.title : "",
    before: typeof merged.videoSetup?.before === "string" ? merged.videoSetup.before : "",
    after: typeof merged.videoSetup?.after === "string" ? merged.videoSetup.after : "",
    pauses: Array.isArray(merged.videoSetup?.pauses)
      ? merged.videoSetup.pauses
          .filter((pause) => pause && typeof pause.id === "string" && pause.id)
          .map((pause) => ({
            id: pause.id,
            atSec: Number.isFinite(pause.atSec) ? Math.max(0, pause.atSec) : 0,
            question: typeof pause.question === "string" ? pause.question : "",
          }))
      : [],
    source: merged.videoSetup?.source === "file" ? "file" : "youtube",
    fileName: typeof merged.videoSetup?.fileName === "string" ? merged.videoSetup.fileName : "",
  };
  const books: Record<string, Book[]> = {};
  if (merged.books && typeof merged.books === "object") {
    for (const [classId, list] of Object.entries(merged.books)) {
      books[classId] = Array.isArray(list) ? list.map((book) => normalizeBook(book)).filter((book): book is Book => Boolean(book)) : [];
    }
  }
  merged.books = books;
  merged.subjectMaterials = normalizeSubjectMaterials(merged.subjectMaterials as Record<string, unknown> | undefined);
  return merged;
}

export function loadState(): ClassroomState {
  if (typeof localStorage === "undefined") return emptyState();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as ClassroomState;
    if (parsed.version !== 1) return emptyState();
    const next = normalizeClassroomState(parsed, parsed.uiLang);
    return migrateLegacyLocalToolData(next).state;
  } catch {
    return emptyState();
  }
}

export function enlargeBoards(boards: BoardRecord[]): BoardRecord[] {
  return boards.map((board) => ({
    ...board,
    pages: board.pages.map((page) => ({
      ...page,
      widgets: page.widgets.map((widget) => enlargeWidget(widget)),
    })),
  }));
}

export function enlargeWidget(widget: BoardWidget): BoardWidget {
  if (widget.type === "dice" && (widget.w < 320 || widget.h < 220)) return { ...widget, w: 340, h: 240 };
  if (widget.type === "talk" && (widget.w < 300 || widget.h < 180)) return { ...widget, w: 320, h: 200 };
  if (widget.type === "noise" && (widget.w < 340 || widget.h < 160)) return { ...widget, w: 380, h: 180 };
  if (widget.type === "clock" && (widget.w < 260 || widget.h < 280)) return { ...widget, w: Math.max(widget.w, 280), h: Math.max(widget.h, 300) };
  if (widget.type === "checklist") {
    const items = Array.isArray(widget.data.items) ? widget.data.items.length : 2;
    const need = Math.max(420, 120 + items * 92 + 80);
    if (widget.w < 460 || widget.h < need) return { ...widget, w: Math.max(widget.w, 480), h: Math.max(widget.h, need) };
  }
  if (widget.type === "heading" && (widget.h < 110 || widget.w < 860)) return { ...widget, w: Math.max(widget.w, 900), h: Math.max(widget.h, 120) };
  if (widget.type === "timer" && (widget.w < 340 || widget.h < 220)) return { ...widget, w: Math.max(widget.w, 360), h: Math.max(widget.h, 240) };
  if (widget.type === "numio" && (widget.w < 640 || widget.h < 440)) return { ...widget, w: Math.max(widget.w, 720), h: Math.max(widget.h, 520) };
  if (widget.type === "schedule" && (widget.w < 460 || widget.h < 320)) return { ...widget, w: Math.max(widget.w, 500), h: Math.max(widget.h, 360) };
  if (widget.type === "traffic" && (widget.w < 280 || widget.h < 200)) return { ...widget, w: Math.max(widget.w, 320), h: Math.max(widget.h, 240) };
  return widget;
}

function migrateBrainFavs(): string[] {
  try {
    const raw = localStorage.getItem("eduars.brain.fav");
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function migrateChecklist(): ChecklistItem[] {
  try {
    const raw = localStorage.getItem("eduars.checklist");
    const parsed = raw ? (JSON.parse(raw) as ChecklistItem[]) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.text === "string") : [];
  } catch {
    return [];
  }
}

function migrateVideo(): VideoSetup {
  try {
    const raw = localStorage.getItem("eduars.video");
    if (!raw) return { link: "", title: "", before: "", after: "", pauses: [], source: "youtube", fileName: "" };
    const parsed = JSON.parse(raw) as Partial<VideoSetup>;
    return {
      link: parsed.link ?? "",
      title: parsed.title ?? "",
      before: parsed.before ?? "",
      after: parsed.after ?? "",
      pauses: parsed.pauses ?? [],
      source: parsed.source === "file" ? "file" : "youtube",
      fileName: parsed.fileName ?? "",
    };
  } catch {
    return { link: "", title: "", before: "", after: "", pauses: [], source: "youtube", fileName: "" };
  }
}

export function saveState(state: ClassroomState) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function activeClass(state: ClassroomState): ClassRecord | null {
  return state.classes.find((c) => c.id === state.activeClassId) ?? state.classes[0] ?? null;
}

export function presentStudents(state: ClassroomState): Student[] {
  const cls = activeClass(state);
  if (!cls) return [];
  const absent = new Set(state.absent[cls.id] ?? []);
  return cls.students.filter((s) => !absent.has(s.id));
}

const LEGACY_TOOL_MIGRATION_MARKER = "eduars.tool_data_migrated.v1";
const LEGACY_TOOL_KEYS = [
  "eduars.checklist",
  "eduars.brain.fav",
  "eduars.video",
  "eduars.board.widgetFavs",
  "eduars.board.widgetRecent",
] as const;

export type LegacyStorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function migrateLegacyLocalToolData(
  state: ClassroomState,
  storage?: LegacyStorageLike | null,
): { state: ClassroomState; migrated: boolean } {
  const store = storage === undefined ? (typeof localStorage === "undefined" ? null : localStorage) : storage;
  if (!store) return { state, migrated: false };
  try {
    if (store.getItem(LEGACY_TOOL_MIGRATION_MARKER) === "1") {
      return { state, migrated: false };
    }
  } catch {
    return { state, migrated: false };
  }

  const readJson = (key: string): unknown => {
    try {
      const raw = store.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  let migrated = false;
  const next: ClassroomState = { ...state };

  if (!next.checklist?.length) {
    const raw = readJson("eduars.checklist");
    if (Array.isArray(raw)) {
      const items = raw.filter((item): item is ChecklistItem => Boolean(item && typeof (item as ChecklistItem).text === "string"));
      if (items.length) { next.checklist = items; migrated = true; }
    }
  }
  if (!next.brainFavs?.length) {
    const raw = readJson("eduars.brain.fav");
    if (Array.isArray(raw)) {
      const favs = raw.filter((id): id is string => typeof id === "string");
      if (favs.length) { next.brainFavs = favs; migrated = true; }
    }
  }
  if (!next.videoSetup?.link && !next.videoSetup?.title && !(next.videoSetup?.pauses?.length)) {
    const raw = readJson("eduars.video");
    if (raw && typeof raw === "object") {
      const v = raw as Partial<VideoSetup>;
      if (v.link || v.title || v.before || v.after || (v.pauses && v.pauses.length)) {
        next.videoSetup = {
          link: v.link ?? "",
          title: v.title ?? "",
          before: v.before ?? "",
          after: v.after ?? "",
          pauses: Array.isArray(v.pauses) ? v.pauses : [],
          source: v.source === "file" ? "file" : "youtube",
          fileName: v.fileName ?? "",
        };
        migrated = true;
      }
    }
  }
  if (!(next.boardWidgetFavs?.length)) {
    const raw = readJson("eduars.board.widgetFavs");
    if (Array.isArray(raw)) {
      const favs = raw.filter((item): item is BoardWidgetType => typeof item === "string");
      if (favs.length) { next.boardWidgetFavs = favs; migrated = true; }
    }
  }
  if (!(next.boardWidgetRecent?.length)) {
    const raw = readJson("eduars.board.widgetRecent");
    if (Array.isArray(raw)) {
      const recent = raw.filter((item): item is BoardWidgetType => typeof item === "string").slice(0, 8);
      if (recent.length) { next.boardWidgetRecent = recent; migrated = true; }
    }
  }

  try {
    for (const key of LEGACY_TOOL_KEYS) store.removeItem(key);
    store.setItem(LEGACY_TOOL_MIGRATION_MARKER, "1");
  } catch {
    /* private mode */
  }
  return { state: next, migrated };
}
