import { uid } from "./id";
import {
  emptyNormalPages,
  emptyState,
  guestHasWork,
  normalizeClassroomState,
  normalizeSubjectMaterials,
  stripInventedStarter,
  SUBJECT_MATERIAL_ROOMS,
  type BoardRecord,
  type ClassRecord,
  type ClassroomState,
  type LessonRecord,
  type QuizRecord,
} from "./storage";
import type { NormalPageDoc } from "./normalsider";

export type GuestMaterialKind = "class" | "board" | "lesson" | "page" | "quiz" | "tools";

export type GuestMaterial = {
  kind: GuestMaterialKind;
  id: string;
  name: string;
  detail: string;
  conflict: boolean;
  accountName: string | null;
};

export type GuestResolutionAction = "import" | "skip" | "keep-both" | "rename";

export type GuestResolution = {
  kind: GuestMaterialKind;
  id: string;
  action: GuestResolutionAction;
  newName?: string;
};

export type GuestPendingRecord = {
  version: 1;
  guest: ClassroomState;
  capturedAt: number;
  idempotencyKey: string;
  userId: string | null;
};

const PENDING_KEY = "eduars.guest.pending.v1";

export function guestPendingKey() {
  return PENDING_KEY;
}

export function guestToolSummary(state: ClassroomState): { hasTools: boolean; detail: string } {
  const parts: string[] = [];
  if (state.checklist?.length) parts.push(`${state.checklist.length} tjekliste`);
  if (state.brainFavs?.length) parts.push(`${state.brainFavs.length} Brain Break-favoritter`);
  if (state.videoSetup?.link || state.videoSetup?.title || state.videoSetup?.fileName) parts.push("videoforløb");
  const materialCount = Object.values(state.subjectMaterials ?? {}).reduce((sum, list) => sum + (list?.length ?? 0), 0);
  if (materialCount) parts.push(`${materialCount} fagmaterialer`);
  return { hasTools: parts.length > 0, detail: parts.join(", ") };
}

export function fingerprintGuest(state: ClassroomState): string {
  const parts = [
    ...state.classes.map((item) => `c:${item.id}:${item.name}:${item.students.map((s) => s.id).join(",")}`),
    ...guestBoards(state).map((item) => `b:${item.id}:${item.title}`),
    ...state.lessons.map((item) => `l:${item.id}:${item.title}`),
    ...(state.normalPages?.docs ?? []).map((item) => `p:${item.id}:${item.title}`),
    ...guestQuizzes(state).map((item) => `q:${item.id}:${item.title}`),
    ...(state.checklist ?? []).map((item) => `chk:${item.id}:${item.text}`),
    ...(state.brainFavs ?? []).map((item) => `bf:${item}`),
    ...(state.videoSetup?.link || state.videoSetup?.title ? [`vid:${state.videoSetup.title}:${state.videoSetup.link}`] : []),
  ];
  return parts.sort().join("|");
}

export function guestBoards(state: ClassroomState): BoardRecord[] {
  return state.boards.filter((board) => board.pages.some((page) => page.widgets.length > 0));
}

export function guestQuizzes(state: ClassroomState): QuizRecord[] {
  return state.quizzes.filter((quiz) => !quiz.template);
}

export function inventoryGuestMaterials(account: ClassroomState, guest: ClassroomState): GuestMaterial[] {
  const classNames = new Set(account.classes.map((item) => item.name.trim().toLowerCase()));
  const boardNames = new Set(account.boards.map((item) => item.title.trim().toLowerCase()));
  const lessonNames = new Set(account.lessons.map((item) => item.title.trim().toLowerCase()));
  const pageNames = new Set((account.normalPages?.docs ?? []).map((item) => item.title.trim().toLowerCase()));
  const quizNames = new Set(account.quizzes.filter((item) => !item.template).map((item) => item.title.trim().toLowerCase()));

  const materials: GuestMaterial[] = [];
  for (const item of guest.classes) {
    const conflict = classNames.has(item.name.trim().toLowerCase());
    materials.push({
      kind: "class",
      id: item.id,
      name: item.name,
      detail: `${item.students.length} elever`,
      conflict,
      accountName: conflict ? item.name : null,
    });
  }
  for (const item of guestBoards(guest)) {
    const conflict = boardNames.has(item.title.trim().toLowerCase());
    materials.push({
      kind: "board",
      id: item.id,
      name: item.title,
      detail: `${item.pages.reduce((n, page) => n + page.widgets.length, 0)} widgets`,
      conflict,
      accountName: conflict ? item.title : null,
    });
  }
  for (const item of guest.lessons) {
    const conflict = lessonNames.has(item.title.trim().toLowerCase());
    materials.push({
      kind: "lesson",
      id: item.id,
      name: item.title,
      detail: `${item.steps.length} trin`,
      conflict,
      accountName: conflict ? item.title : null,
    });
  }
  for (const item of guest.normalPages?.docs ?? []) {
    const conflict = pageNames.has(item.title.trim().toLowerCase());
    materials.push({
      kind: "page",
      id: item.id,
      name: item.title,
      detail: `${item.text.length} tegn`,
      conflict,
      accountName: conflict ? item.title : null,
    });
  }
  for (const item of guestQuizzes(guest)) {
    const conflict = quizNames.has(item.title.trim().toLowerCase());
    materials.push({
      kind: "quiz",
      id: item.id,
      name: item.title,
      detail: `${item.questions.length} spørgsmål`,
      conflict,
      accountName: conflict ? item.title : null,
    });
  }
  const toolInfo = guestToolSummary(guest);
  if (toolInfo.hasTools) {
    materials.push({
      kind: "tools",
      id: "guest-tools",
      name: "Værktøjsdata",
      detail: toolInfo.detail,
      conflict: false,
      accountName: null,
    });
  }
  return materials;
}

export function defaultResolutions(materials: GuestMaterial[], mode: "all" | "selected", selected?: Set<string>): GuestResolution[] {
  return materials.map((item) => {
    const key = `${item.kind}:${item.id}`;
    const chosen = mode === "all" || Boolean(selected?.has(key));
    if (!chosen) return { kind: item.kind, id: item.id, action: "skip" };
    if (item.conflict) return { kind: item.kind, id: item.id, action: "keep-both" };
    return { kind: item.kind, id: item.id, action: "import" };
  });
}

export function validateClassroomReferences(state: ClassroomState): string[] {
  const errors: string[] = [];
  const classIds = new Set(state.classes.map((item) => item.id));
  const studentIds = new Set(state.classes.flatMap((item) => item.students.map((student) => student.id)));
  const studentsByClass = new Map(state.classes.map((item) => [item.id, new Set(item.students.map((student) => student.id))]));
  const boardIds = new Set(state.boards.map((item) => item.id));
  const lessonIds = new Set(state.lessons.map((item) => item.id));
  const quizIds = new Set(state.quizzes.map((item) => item.id));
  const pageIds = new Set([...(state.normalPages?.docs ?? []), ...(state.normalPages?.trash ?? [])].map((item) => item.id));

  if (state.activeClassId && !classIds.has(state.activeClassId)) errors.push("active-class-missing");
  if (state.activeBoardId && !boardIds.has(state.activeBoardId)) errors.push("active-board-missing");
  if (state.activeLessonId && !lessonIds.has(state.activeLessonId)) errors.push("active-lesson-missing");
  if (state.normalPages?.activeId && !pageIds.has(state.normalPages.activeId) && (state.normalPages.docs?.length ?? 0) > 0) {
    errors.push("active-page-missing");
  }

  const seen = new Set<string>();
  const claim = (id: string, label: string) => {
    if (!id) {
      errors.push(`${label}-empty-id`);
      return;
    }
    if (seen.has(id)) errors.push(`${label}-duplicate-id`);
    seen.add(id);
  };
  for (const cls of state.classes) {
    claim(cls.id, "class");
    for (const student of cls.students) claim(student.id, "student");
  }
  for (const board of state.boards) {
    claim(board.id, "board");
    for (const page of board.pages) {
      claim(page.id, "board-page");
      for (const widget of page.widgets) claim(widget.id, "widget");
    }
  }
  for (const lesson of state.lessons) {
    claim(lesson.id, "lesson");
    for (const step of lesson.steps) claim(step.id, "lesson-step");
  }
  for (const quiz of state.quizzes) {
    claim(quiz.id, "quiz");
    for (const question of quiz.questions) claim(question.id, "quiz-question");
  }
  for (const doc of [...(state.normalPages?.docs ?? []), ...(state.normalPages?.trash ?? [])]) {
    claim(doc.id, "page");
    if (doc.classId && !classIds.has(doc.classId)) errors.push("page-class-missing");
  }

  for (const classId of Object.keys(state.absent ?? {})) {
    if (!classIds.has(classId)) errors.push("absent-class-missing");
    const allowed = studentsByClass.get(classId) ?? new Set();
    for (const studentId of state.absent[classId] ?? []) {
      if (!allowed.has(studentId)) errors.push("absent-student-missing");
    }
  }
  for (const classId of Object.keys(state.books ?? {})) {
    if (!classIds.has(classId)) errors.push("books-class-missing");
  }
  for (const classId of Object.keys(state.bookGoal ?? {})) {
    if (!classIds.has(classId)) errors.push("book-goal-class-missing");
  }
  for (const classId of Object.keys(state.seating ?? {})) {
    if (!classIds.has(classId)) errors.push("seating-class-missing");
    const allowed = studentsByClass.get(classId) ?? new Set();
    for (const desk of state.seating[classId]?.desks ?? []) {
      if (desk.studentId && !allowed.has(desk.studentId)) errors.push("seating-student-missing");
    }
  }
  for (const classId of Object.keys(state.groups ?? {})) {
    if (!classIds.has(classId)) errors.push("groups-class-missing");
    const allowed = studentsByClass.get(classId) ?? new Set();
    for (const group of state.groups[classId] ?? []) {
      for (const studentId of group) {
        if (!allowed.has(studentId)) errors.push("groups-student-missing");
      }
    }
  }
  for (const classId of Object.keys(state.groupRules ?? {})) {
    if (!classIds.has(classId)) errors.push("group-rules-class-missing");
    const allowed = studentsByClass.get(classId) ?? new Set();
    for (const rule of state.groupRules[classId] ?? []) {
      if (!allowed.has(rule.a) || !allowed.has(rule.b)) errors.push("group-rule-student-missing");
    }
  }
  for (const classId of Object.keys(state.groupSettings ?? {})) {
    if (!classIds.has(classId)) errors.push("group-settings-class-missing");
  }
  if (state.teaching?.classId && !classIds.has(state.teaching.classId)) errors.push("teaching-class-missing");
  if (state.teaching?.lessonId && !lessonIds.has(state.teaching.lessonId)) errors.push("teaching-lesson-missing");
  for (const lessonId of Object.values(state.weekPlan ?? {})) {
    if (lessonId && !lessonIds.has(lessonId)) errors.push("week-plan-lesson-missing");
  }
  for (const report of state.quizReports ?? []) {
    if (report.quizId && !quizIds.has(report.quizId) && !report.quizId.startsWith("tpl-")) errors.push("quiz-report-missing");
  }
  void studentIds;
  return [...new Set(errors)];
}

export function collectObjectIds(state: ClassroomState): string[] {
  return [
    ...state.classes.map((item) => item.id),
    ...state.classes.flatMap((item) => item.students.map((student) => student.id)),
    ...state.boards.map((item) => item.id),
    ...state.boards.flatMap((board) => board.pages.map((page) => page.id)),
    ...state.boards.flatMap((board) => board.pages.flatMap((page) => page.widgets.map((widget) => widget.id))),
    ...state.lessons.map((item) => item.id),
    ...state.lessons.flatMap((lesson) => lesson.steps.map((step) => step.id)),
    ...state.quizzes.map((item) => item.id),
    ...state.quizzes.flatMap((quiz) => quiz.questions.map((question) => question.id)),
    ...(state.normalPages?.docs ?? []).map((item) => item.id),
    ...(state.normalPages?.trash ?? []).map((item) => item.id),
    ...Object.values(state.books ?? {}).flatMap((books) => books.map((book) => book.id)),
    ...Object.values(state.subjectMaterials ?? {}).flatMap((materials) => (materials ?? []).map((item) => item.id)),
  ];
}

function mergeGuestSubjectMaterials(
  account: ClassroomState["subjectMaterials"] | undefined,
  guest: ClassroomState["subjectMaterials"] | undefined,
): ClassroomState["subjectMaterials"] {
  const next = normalizeSubjectMaterials(account as Record<string, unknown> | undefined);
  const incoming = normalizeSubjectMaterials(guest as Record<string, unknown> | undefined);
  for (const room of SUBJECT_MATERIAL_ROOMS) {
    const seen = new Set(next[room].map((item) => item.id));
    for (const item of incoming[room]) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      next[room].push({ ...item, id: uid("mat") });
    }
  }
  return next;
}

function resolutionFor(resolutions: GuestResolution[], kind: GuestMaterialKind, id: string): GuestResolution {
  return resolutions.find((item) => item.kind === kind && item.id === id) ?? { kind, id, action: "skip" };
}

function resolvedName(original: string, resolution: GuestResolution, taken: Set<string>): string {
  if (resolution.action === "rename") {
    const next = (resolution.newName ?? "").trim();
    if (!next) throw new Error("rename-required");
    return next;
  }
  if (resolution.action === "keep-both" || taken.has(original.trim().toLowerCase())) {
    let candidate = `${original} (gæst)`;
    let n = 2;
    while (taken.has(candidate.trim().toLowerCase())) {
      candidate = `${original} (gæst ${n})`;
      n += 1;
    }
    return candidate;
  }
  return original;
}

function remapClass(cls: ClassRecord, name: string): { record: ClassRecord; studentMap: Map<string, string> } {
  const studentMap = new Map<string, string>();
  const students = cls.students.map((student) => {
    const id = uid("st");
    studentMap.set(student.id, id);
    return { ...student, id };
  });
  return { record: { ...cls, id: uid("class"), name, students }, studentMap };
}

function remapBoard(board: BoardRecord, title: string): BoardRecord {
  return {
    ...board,
    id: uid("board"),
    title,
    pages: board.pages.map((page) => ({
      ...page,
      id: uid("page"),
      widgets: page.widgets.map((widget) => ({ ...widget, id: uid("w") })),
    })),
  };
}

function remapLesson(lesson: LessonRecord, title: string): LessonRecord {
  return {
    ...lesson,
    id: uid("lesson"),
    title,
    steps: lesson.steps.map((step) => ({ ...step, id: uid("step") })),
  };
}

function remapQuiz(quiz: QuizRecord, title: string): QuizRecord {
  return {
    ...quiz,
    id: uid("quiz"),
    title,
    template: false,
    questions: quiz.questions.map((question) => ({ ...question, id: uid("q") })),
  };
}

function remapPage(doc: NormalPageDoc, title: string, classMap: Map<string, string>): NormalPageDoc {
  return {
    ...doc,
    id: uid("np"),
    title,
    classId: doc.classId ? (classMap.get(doc.classId) ?? null) : null,
  };
}

export function applyGuestMigration(
  accountInput: ClassroomState,
  guestInput: ClassroomState,
  resolutions: GuestResolution[],
): ClassroomState {
  const account = normalizeClassroomState(accountInput, accountInput.uiLang);
  const guest = stripInventedStarter(normalizeClassroomState(guestInput, guestInput.uiLang));
  const next = normalizeClassroomState(
    {
      ...account,
      classes: [...account.classes],
      boards: [...account.boards],
      lessons: [...account.lessons],
      quizzes: [...account.quizzes],
      books: { ...account.books },
      bookGoal: { ...account.bookGoal },
      seating: { ...account.seating },
      groups: { ...account.groups },
      groupRules: { ...account.groupRules },
      groupSettings: { ...account.groupSettings },
      stationPlans: { ...(account.stationPlans ?? {}) },
      dayPlans: { ...(account.dayPlans ?? {}) },
      absent: { ...account.absent },
      normalPages: {
        ...(account.normalPages ?? emptyNormalPages()),
        docs: [...(account.normalPages?.docs ?? [])],
        trash: [...(account.normalPages?.trash ?? [])],
      },
    },
    account.uiLang,
  );

  const classNames = new Set(next.classes.map((item) => item.name.trim().toLowerCase()));
  const boardNames = new Set(next.boards.map((item) => item.title.trim().toLowerCase()));
  const lessonNames = new Set(next.lessons.map((item) => item.title.trim().toLowerCase()));
  const pageNames = new Set(next.normalPages.docs.map((item) => item.title.trim().toLowerCase()));
  const quizNames = new Set(next.quizzes.filter((item) => !item.template).map((item) => item.title.trim().toLowerCase()));
  const classMap = new Map<string, string>();
  const studentMap = new Map<string, string>();

  for (const cls of guest.classes) {
    const resolution = resolutionFor(resolutions, "class", cls.id);
    if (resolution.action === "skip") continue;
    const name = resolvedName(cls.name, resolution, classNames);
    const remapped = remapClass(cls, name);
    classMap.set(cls.id, remapped.record.id);
    for (const [from, to] of remapped.studentMap) studentMap.set(from, to);
    next.classes.push(remapped.record);
    classNames.add(name.trim().toLowerCase());
    next.books[remapped.record.id] = (guest.books[cls.id] ?? []).map((book) => ({
      ...book,
      id: uid("book"),
      status: book.status ?? "available",
      borrower: book.borrower ?? "",
    }));
    if (guest.bookGoal[cls.id] != null) next.bookGoal[remapped.record.id] = guest.bookGoal[cls.id];
    if (guest.absent[cls.id]) {
      next.absent[remapped.record.id] = guest.absent[cls.id].map((id) => studentMap.get(id) ?? id).filter((id) => remapped.record.students.some((s) => s.id === id));
    }
    if (guest.seating[cls.id]) {
      const seating = guest.seating[cls.id];
      next.seating[remapped.record.id] = {
        ...seating,
        desks: seating.desks.map((desk) => ({
          ...desk,
          id: uid("desk"),
          studentId: desk.studentId ? (studentMap.get(desk.studentId) ?? null) : null,
        })),
        lockedDeskIds: [],
        layouts: (seating.layouts ?? []).map((layout) => ({
          ...layout,
          id: uid("layout"),
          desks: layout.desks.map((desk) => ({
            ...desk,
            id: uid("desk"),
            studentId: desk.studentId ? (studentMap.get(desk.studentId) ?? null) : null,
          })),
        })),
      };
    }
    if (guest.groups[cls.id]) {
      next.groups[remapped.record.id] = guest.groups[cls.id].map((group) => group.map((id) => studentMap.get(id) ?? id).filter((id) => remapped.record.students.some((s) => s.id === id)));
    }
    if (guest.stationPlans?.[cls.id]) {
      const plan = guest.stationPlans[cls.id];
      next.stationPlans[remapped.record.id] = {
        ...plan,
        teamIds: (plan.teamIds ?? []).map((team) => team.map((id) => studentMap.get(id) ?? id).filter((id) => remapped.record.students.some((s) => s.id === id))),
      };
    }
    if (guest.dayPlans?.[cls.id]) {
      next.dayPlans[remapped.record.id] = { ...guest.dayPlans[cls.id] };
    }
    if (guest.groupRules[cls.id]) {
      next.groupRules[remapped.record.id] = guest.groupRules[cls.id]
        .map((rule) => ({ ...rule, a: studentMap.get(rule.a) ?? "", b: studentMap.get(rule.b) ?? "" }))
        .filter((rule) => rule.a && rule.b);
    }
    if (guest.groupSettings[cls.id]) {
      const settings = guest.groupSettings[cls.id];
      next.groupSettings[remapped.record.id] = {
        ...settings,
        locks: Object.fromEntries(
          Object.entries(settings.locks ?? {})
            .map(([id, group]) => [studentMap.get(id) ?? "", group] as const)
            .filter(([id]) => Boolean(id)),
        ),
        history: (settings.history ?? []).map((entry) => entry.map((group) => group.map((id) => studentMap.get(id) ?? id))),
        saved: (settings.saved ?? []).map((saved) => ({
          ...saved,
          id: uid("gs"),
          groups: saved.groups.map((group) => group.map((id) => studentMap.get(id) ?? id)),
        })),
        previousPairs: settings.previousPairs ?? [],
      };
    }
  }

  for (const board of guestBoards(guest)) {
    const resolution = resolutionFor(resolutions, "board", board.id);
    if (resolution.action === "skip") continue;
    const title = resolvedName(board.title, resolution, boardNames);
    next.boards.push(remapBoard(board, title));
    boardNames.add(title.trim().toLowerCase());
  }

  for (const lesson of guest.lessons) {
    const resolution = resolutionFor(resolutions, "lesson", lesson.id);
    if (resolution.action === "skip") continue;
    const title = resolvedName(lesson.title, resolution, lessonNames);
    next.lessons.push(remapLesson(lesson, title));
    lessonNames.add(title.trim().toLowerCase());
  }

  for (const doc of guest.normalPages?.docs ?? []) {
    const resolution = resolutionFor(resolutions, "page", doc.id);
    if (resolution.action === "skip") continue;
    const title = resolvedName(doc.title, resolution, pageNames);
    next.normalPages.docs.push(remapPage(doc, title, classMap));
    pageNames.add(title.trim().toLowerCase());
  }

  for (const quiz of guestQuizzes(guest)) {
    const resolution = resolutionFor(resolutions, "quiz", quiz.id);
    if (resolution.action === "skip") continue;
    const title = resolvedName(quiz.title, resolution, quizNames);
    next.quizzes.push(remapQuiz(quiz, title));
    quizNames.add(title.trim().toLowerCase());
  }

  const toolsResolution = resolutions.find((item) => item.kind === "tools" && item.id === "guest-tools");
  const importTools = !toolsResolution || toolsResolution.action !== "skip";
  const mergeChecklist = (existing: ClassroomState["checklist"], incoming: ClassroomState["checklist"]) => {
    const seen = new Set(existing.map((item) => item.text.trim().toLowerCase()));
    const merged = [...existing];
    for (const item of incoming) {
      const key = item.text.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push({ ...item, id: uid("chk") });
    }
    return merged;
  };

  if (!account.classes.length && !account.lessons.length && !guestBoards(account).length && !(account.normalPages?.docs.length)) {
    next.theme = guest.theme;
    next.uiLang = guest.uiLang;
    next.mode = guest.mode;
    next.favorites = guest.favorites.length ? guest.favorites : next.favorites;
    if (importTools) {
      next.checklist = guest.checklist.length ? mergeChecklist(next.checklist, guest.checklist) : next.checklist;
      next.brainFavs = [...new Set([...next.brainFavs, ...guest.brainFavs])];
      if (guest.videoSetup.link || guest.videoSetup.title || guest.videoSetup.fileName) next.videoSetup = guest.videoSetup;
      next.subjectMaterials = mergeGuestSubjectMaterials(next.subjectMaterials, guest.subjectMaterials);
    }
    if (guest.writing.text) next.writing = guest.writing;
    if (Object.keys(guest.numio ?? {}).length) next.numio = guest.numio;
  } else {
    const fav = new Set([...next.favorites, ...guest.favorites]);
    next.favorites = [...fav];
    if (importTools) {
      if (guest.checklist.length) next.checklist = mergeChecklist(next.checklist, guest.checklist);
      if (guest.brainFavs.length) next.brainFavs = [...new Set([...next.brainFavs, ...guest.brainFavs])];
      if (!next.videoSetup.link && !next.videoSetup.title && !next.videoSetup.fileName && (guest.videoSetup.link || guest.videoSetup.title || guest.videoSetup.fileName)) {
        next.videoSetup = guest.videoSetup;
      }
      next.subjectMaterials = mergeGuestSubjectMaterials(next.subjectMaterials, guest.subjectMaterials);
    }
  }

  if (!next.activeClassId) next.activeClassId = next.classes[0]?.id ?? null;
  if (!next.activeBoardId) next.activeBoardId = next.boards[0]?.id ?? null;
  if (!next.normalPages.activeId) next.normalPages.activeId = next.normalPages.docs[0]?.id ?? null;
  const activePage = next.normalPages.docs.find((doc) => doc.id === next.normalPages.activeId) ?? next.normalPages.docs[0];
  next.normalPagesText = activePage?.text ?? next.normalPagesText;
  return next;
}

export function mergeGuestWorkspace(account: ClassroomState, guest: ClassroomState): ClassroomState {
  const materials = inventoryGuestMaterials(account, guest);
  return applyGuestMigration(account, guest, defaultResolutions(materials, "all"));
}

export function readGuestPending(): GuestPendingRecord | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuestPendingRecord;
    if (parsed?.version !== 1 || !parsed.guest) return null;
    return { ...parsed, guest: normalizeClassroomState(parsed.guest, parsed.guest.uiLang) };
  } catch {
    return null;
  }
}

export function writeGuestPending(record: GuestPendingRecord) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(PENDING_KEY, JSON.stringify(record));
}

export function clearGuestPending() {
  if (typeof localStorage === "undefined") return;
  localStorage.removeItem(PENDING_KEY);
}

export function captureGuestPending(guest: ClassroomState, userId: string | null): GuestPendingRecord {
  const existing = readGuestPending();
  const clean = stripInventedStarter(normalizeClassroomState(guest, guest.uiLang));
  const record: GuestPendingRecord = {
    version: 1,
    guest: clean,
    capturedAt: existing?.capturedAt ?? Date.now(),
    idempotencyKey: existing?.idempotencyKey ?? uid("gmig"),
    userId,
  };
  writeGuestPending(record);
  return record;
}

export function guestStateHasMigratableWork(state: ClassroomState): boolean {
  const clean = stripInventedStarter(normalizeClassroomState(state, state.uiLang));
  return guestHasWork(clean) || guestQuizzes(clean).length > 0 || guestToolSummary(clean).hasTools;
}

export function emptyAccountLike(state: ClassroomState): boolean {
  return !guestStateHasMigratableWork(state) && state.classes.length === 0;
}

export function sanitizeGuestPayload(input: unknown): ClassroomState {
  const parsed = (input && typeof input === "object" ? input : {}) as Partial<ClassroomState>;
  return stripInventedStarter(normalizeClassroomState(parsed, parsed.uiLang ?? "da"));
}

export { emptyState };
