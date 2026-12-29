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
export function validateWorkspacePayload(state: unknown): WorkspacePayloadIssue[] {
  const issues: WorkspacePayloadIssue[] = [];
  if (!isRecord(state)) {
    return [{ path: "state", code: "state-not-object" }];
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
        if (step.minutes !== undefined && !finiteNumber(step.minutes)) issues.push({ path: `${path}.minutes`, code: "step-minutes" });
      });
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
