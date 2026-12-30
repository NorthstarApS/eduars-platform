import type { ClassroomState } from "./storage";

export type WorkspacePayloadIssue = {
  path: string;
  code: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function finiteNumber(value: unknown): boolean {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Reject payloads that would fail projection or overwrite saved fields with holes.
 * Load-time normalize may repair older snapshots; a save must already be complete.
 */
const REQUIRED_ARRAYS = ["classes", "lessons", "boards", "checklist", "brainFavs"] as const;
const REQUIRED_OBJECTS = ["books", "bookGoal", "weekPlan", "videoSetup", "normalPages", "subjectMaterials"] as const;
const WEEKDAYS = ["man", "tir", "ons", "tor", "fre"] as const;
const BOOK_STATUSES = new Set(["available", "loaned", "returned"]);
const SUBJECT_ROOMS = ["dansk", "sprog", "historie", "naturfag", "geografi", "musik"] as const;

export function validateWorkspacePayload(state: unknown): WorkspacePayloadIssue[] {
  const issues: WorkspacePayloadIssue[] = [];
  if (!isRecord(state)) {
    return [{ path: "state", code: "state-not-object" }];
  }
  for (const key of REQUIRED_ARRAYS) {
    if (!(key in state) || !Array.isArray(state[key])) {
      issues.push({ path: key, code: `${key}-required-array` });
    }
  }
  for (const key of REQUIRED_OBJECTS) {
    if (!(key in state) || !isRecord(state[key])) {
      issues.push({ path: key, code: `${key}-required-object` });
    }
  }
  if ("lessons" in state && !Array.isArray(state.lessons)) {
    issues.push({ path: "lessons", code: "lessons-not-array" });
  }
  if (Array.isArray(state.lessons)) {
    state.lessons.forEach((lesson, lessonIndex) => {
      if (!isRecord(lesson)) {
        issues.push({ path: `lessons.${lessonIndex}`, code: "lesson-not-object" });
        return;
      }
      if (typeof lesson.id !== "string" || !lesson.id) issues.push({ path: `lessons.${lessonIndex}.id`, code: "lesson-id" });
      if (typeof lesson.title !== "string") issues.push({ path: `lessons.${lessonIndex}.title`, code: "lesson-title" });
      if (!Array.isArray(lesson.steps)) {
        issues.push({ path: `lessons.${lessonIndex}.steps`, code: "lesson-steps" });
        return;
      }
      lesson.steps.forEach((step, stepIndex) => {
        const path = `lessons.${lessonIndex}.steps.${stepIndex}`;
        if (!isRecord(step)) {
          issues.push({ path, code: "step-not-object" });
          return;
        }
        if (typeof step.id !== "string" || !step.id) issues.push({ path: `${path}.id`, code: "step-id" });
        if (typeof step.toolId !== "string" || !step.toolId.trim()) issues.push({ path: `${path}.toolId`, code: "step-tool-id" });
        if (typeof step.title !== "string") issues.push({ path: `${path}.title`, code: "step-title" });
        if (!finiteNumber(step.minutes) || Number(step.minutes) <= 0) issues.push({ path: `${path}.minutes`, code: "step-minutes" });
      });
    });
  }
  if (isRecord(state.books)) {
    for (const [classId, books] of Object.entries(state.books)) {
      if (!Array.isArray(books)) {
        issues.push({ path: `books.${classId}`, code: "books-not-array" });
        continue;
      }
      books.forEach((book, index) => {
        const path = `books.${classId}.${index}`;
        if (!isRecord(book)) {
          issues.push({ path, code: "book-not-object" });
          return;
        }
        if (typeof book.id !== "string" || !book.id) issues.push({ path: `${path}.id`, code: "book-id" });
        if (typeof book.title !== "string" || !book.title.trim()) issues.push({ path: `${path}.title`, code: "book-title" });
        if (book.pages !== undefined && !finiteNumber(book.pages)) issues.push({ path: `${path}.pages`, code: "book-pages" });
        if (book.status !== undefined && (typeof book.status !== "string" || !BOOK_STATUSES.has(book.status))) {
          issues.push({ path: `${path}.status`, code: "book-status" });
        }
        if (book.borrower !== undefined && typeof book.borrower !== "string") {
          issues.push({ path: `${path}.borrower`, code: "book-borrower" });
        }
      });
    }
  }
  if (isRecord(state.bookGoal)) {
    for (const [classId, goal] of Object.entries(state.bookGoal)) {
      if (!finiteNumber(goal) || Number(goal) < 1) issues.push({ path: `bookGoal.${classId}`, code: "book-goal" });
    }
  }
  if (isRecord(state.weekPlan)) {
    for (const day of WEEKDAYS) {
      const value = state.weekPlan[day];
      if (value != null && (typeof value !== "string" || !value)) {
        issues.push({ path: `weekPlan.${day}`, code: "week-plan-lesson-id" });
      }
    }
  }
  if (Array.isArray(state.checklist)) {
    state.checklist.forEach((item, index) => {
      const path = `checklist.${index}`;
      if (!isRecord(item)) {
        issues.push({ path, code: "checklist-not-object" });
        return;
      }
      if (typeof item.id !== "string" || !item.id) issues.push({ path: `${path}.id`, code: "checklist-id" });
      if (typeof item.text !== "string") issues.push({ path: `${path}.text`, code: "checklist-text" });
      if (typeof item.done !== "boolean") issues.push({ path: `${path}.done`, code: "checklist-done" });
    });
  }
  if (Array.isArray(state.brainFavs)) {
    state.brainFavs.forEach((id, index) => {
      if (typeof id !== "string" || !id) issues.push({ path: `brainFavs.${index}`, code: "brain-fav-id" });
    });
  }
  if (isRecord(state.videoSetup)) {
    for (const key of ["link", "title", "before", "after"] as const) {
      if (state.videoSetup[key] !== undefined && typeof state.videoSetup[key] !== "string") {
        issues.push({ path: `videoSetup.${key}`, code: "video-text" });
      }
    }
    if (state.videoSetup.pauses !== undefined && !Array.isArray(state.videoSetup.pauses)) {
      issues.push({ path: "videoSetup.pauses", code: "video-pauses-not-array" });
    }
    if (Array.isArray(state.videoSetup.pauses)) {
      state.videoSetup.pauses.forEach((pause, index) => {
        const path = `videoSetup.pauses.${index}`;
        if (!isRecord(pause)) {
          issues.push({ path, code: "video-pause-not-object" });
          return;
        }
        if (typeof pause.id !== "string" || !pause.id) issues.push({ path: `${path}.id`, code: "video-pause-id" });
        if (!finiteNumber(pause.atSec) || Number(pause.atSec) < 0) issues.push({ path: `${path}.atSec`, code: "video-pause-at" });
        if (typeof pause.question !== "string") issues.push({ path: `${path}.question`, code: "video-pause-question" });
      });
    }
    if (state.videoSetup.source !== undefined && state.videoSetup.source !== "youtube" && state.videoSetup.source !== "file") {
      issues.push({ path: "videoSetup.source", code: "video-source" });
    }
    if (state.videoSetup.fileName !== undefined && typeof state.videoSetup.fileName !== "string") {
      issues.push({ path: "videoSetup.fileName", code: "video-file-name" });
    }
  }
  if (isRecord(state.subjectMaterials)) {
    for (const [room, materials] of Object.entries(state.subjectMaterials)) {
      if (!SUBJECT_ROOMS.includes(room as (typeof SUBJECT_ROOMS)[number])) {
        issues.push({ path: `subjectMaterials.${room}`, code: "subject-room" });
        continue;
      }
      if (!Array.isArray(materials)) {
        issues.push({ path: `subjectMaterials.${room}`, code: "subject-materials-not-array" });
        continue;
      }
      materials.forEach((item, index) => {
        const path = `subjectMaterials.${room}.${index}`;
        if (!isRecord(item)) {
          issues.push({ path, code: "subject-material-not-object" });
          return;
        }
        if (typeof item.id !== "string" || !item.id) issues.push({ path: `${path}.id`, code: "subject-material-id" });
        if (typeof item.title !== "string" || !item.title.trim()) issues.push({ path: `${path}.title`, code: "subject-material-title" });
        if (item.body !== undefined && typeof item.body !== "string") issues.push({ path: `${path}.body`, code: "subject-material-body" });
        if (item.createdAt !== undefined && !finiteNumber(item.createdAt)) issues.push({ path: `${path}.createdAt`, code: "subject-material-created" });
        if (item.updatedAt !== undefined && !finiteNumber(item.updatedAt)) issues.push({ path: `${path}.updatedAt`, code: "subject-material-updated" });
      });
    }
  }
  if ("numio" in state && state.numio != null && !isRecord(state.numio)) {
    issues.push({ path: "numio", code: "numio-not-object" });
  }
  if (isRecord(state.numio)) {
    for (const [instanceId, record] of Object.entries(state.numio)) {
      if (!instanceId) issues.push({ path: "numio", code: "numio-instance-id" });
      if (record == null) continue;
      if (!isRecord(record)) {
        issues.push({ path: `numio.${instanceId}`, code: "numio-record-not-object" });
        continue;
      }
      if (record.json !== undefined && typeof record.json !== "string") {
        issues.push({ path: `numio.${instanceId}.json`, code: "numio-json" });
      }
      if (typeof record.json === "string" && record.json) {
        try {
          const parsed = JSON.parse(record.json) as { objs?: unknown };
          if (!parsed || !Array.isArray(parsed.objs)) issues.push({ path: `numio.${instanceId}.json`, code: "numio-objs" });
        } catch {
          issues.push({ path: `numio.${instanceId}.json`, code: "numio-json-parse" });
        }
      }
      if (record.revision !== undefined && !finiteNumber(record.revision)) {
        issues.push({ path: `numio.${instanceId}.revision`, code: "numio-revision" });
      }
    }
  }
  if ("wheelPick" in state && state.wheelPick != null && !isRecord(state.wheelPick)) {
    issues.push({ path: "wheelPick", code: "wheel-pick-not-object" });
  }
  if ("quizReports" in state && state.quizReports != null && !Array.isArray(state.quizReports)) {
    issues.push({ path: "quizReports", code: "quiz-reports-not-array" });
  }
  if (Array.isArray(state.quizReports)) {
    state.quizReports.forEach((report, index) => {
      const path = `quizReports.${index}`;
      if (!isRecord(report)) {
        issues.push({ path, code: "quiz-report-not-object" });
        return;
      }
      if (typeof report.id !== "string" || !report.id) issues.push({ path: `${path}.id`, code: "quiz-report-id" });
      if (typeof report.quizId !== "string") issues.push({ path: `${path}.quizId`, code: "quiz-report-quiz-id" });
      if (typeof report.title !== "string") issues.push({ path: `${path}.title`, code: "quiz-report-title" });
      if (!finiteNumber(report.playedAt)) issues.push({ path: `${path}.playedAt`, code: "quiz-report-played-at" });
      if (!finiteNumber(report.questionCount) || Number(report.questionCount) < 0) {
        issues.push({ path: `${path}.questionCount`, code: "quiz-report-question-count" });
      }
      if (!finiteNumber(report.answerCount) || Number(report.answerCount) < 0) {
        issues.push({ path: `${path}.answerCount`, code: "quiz-report-answer-count" });
      }
      if (report.questions !== undefined && !Array.isArray(report.questions)) {
        issues.push({ path: `${path}.questions`, code: "quiz-report-questions-not-array" });
      }
      if (report.answers !== undefined && !Array.isArray(report.answers)) {
        issues.push({ path: `${path}.answers`, code: "quiz-report-answers-not-array" });
      }
      if (Array.isArray(report.answers)) {
        report.answers.forEach((answer, answerIndex) => {
          const answerPath = `${path}.answers.${answerIndex}`;
          if (!isRecord(answer)) {
            issues.push({ path: answerPath, code: "quiz-report-answer-not-object" });
            return;
          }
          if (typeof answer.studentId !== "string" || !answer.studentId) {
            issues.push({ path: `${answerPath}.studentId`, code: "quiz-report-answer-student" });
          }
          if (!finiteNumber(answer.qIndex) || Number(answer.qIndex) < 0) {
            issues.push({ path: `${answerPath}.qIndex`, code: "quiz-report-answer-qindex" });
          }
          if (!finiteNumber(answer.option) || Number(answer.option) < 0) {
            issues.push({ path: `${answerPath}.option`, code: "quiz-report-answer-option" });
          }
          if (answer.studentName !== undefined && typeof answer.studentName !== "string") {
            issues.push({ path: `${answerPath}.studentName`, code: "quiz-report-answer-name" });
          }
          if (answer.optionText !== undefined && typeof answer.optionText !== "string") {
            issues.push({ path: `${answerPath}.optionText`, code: "quiz-report-answer-text" });
          }
          if (answer.correct !== undefined && typeof answer.correct !== "boolean") {
            issues.push({ path: `${answerPath}.correct`, code: "quiz-report-answer-correct" });
          }
        });
      }
    });
  }
  if ("normalPages" in state && state.normalPages != null && !isRecord(state.normalPages)) {
    issues.push({ path: "normalPages", code: "normal-pages-not-object" });
  }
  if (isRecord(state.normalPages)) {
    for (const bucket of ["docs", "trash"] as const) {
      const docs = state.normalPages[bucket];
      if (docs == null) continue;
      if (!Array.isArray(docs)) {
        issues.push({ path: `normalPages.${bucket}`, code: "pages-not-array" });
        continue;
      }
      docs.forEach((doc, index) => {
        const path = `normalPages.${bucket}.${index}`;
        if (!isRecord(doc)) {
          issues.push({ path, code: "page-not-object" });
          return;
        }
        if (typeof doc.id !== "string" || !doc.id) issues.push({ path: `${path}.id`, code: "page-id" });
        if (doc.createdAt === undefined || !finiteNumber(doc.createdAt)) issues.push({ path: `${path}.createdAt`, code: "page-created-at" });
        if (doc.updatedAt !== undefined && !finiteNumber(doc.updatedAt)) issues.push({ path: `${path}.updatedAt`, code: "page-updated-at" });
      });
    }
  }
  return issues;
}

export class InvalidWorkspacePayloadError extends Error {
  readonly issues: WorkspacePayloadIssue[];

  constructor(issues: WorkspacePayloadIssue[]) {
    super("invalid-workspace-payload");
    this.name = "InvalidWorkspacePayloadError";
    this.issues = issues;
  }
}

export function assertWorkspacePayload(state: ClassroomState | unknown): void {
  const issues = validateWorkspacePayload(state);
  if (issues.length) throw new InvalidWorkspacePayloadError(issues);
}
