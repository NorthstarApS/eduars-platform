import type { ClassroomState } from "../lib/classroom/storage";
import { emptyState, normalizeClassroomState } from "../lib/classroom/storage";
import { assertWorkspacePayload, InvalidWorkspacePayloadError } from "../lib/classroom/workspace-payload";
import { query, withTx } from "./db.server";
import { assertWorkspaceOwner } from "./authz.server";
import { entitlementsFor } from "./entitlements.server";
import { assertIdsNotOwnedElsewhere } from "./workspace-ids.server";

export type WorkspaceLoad = {
  workspaceId: string;
  revision: number;
  hasSnapshot: boolean;
  state: ClassroomState;
};

export async function loadWorkspace(userId: string, workspaceId: string): Promise<WorkspaceLoad> {
  await assertWorkspaceOwner(userId, workspaceId);
  // A single statement keeps the state and revision consistent with a concurrent first save.
  const loaded = await query<{ revision: number; has_snapshot: boolean; state: ClassroomState | null }>(
    `select coalesce(s.revision, w.revision) as revision,
            s.workspace_id is not null as has_snapshot,
            s.state
       from workspaces w
       left join workspace_snapshots s on s.workspace_id = w.id
      where w.id = $1`,
    [workspaceId],
  );
  const row = loaded.rows[0];
  if (row?.has_snapshot && row.state) {
    return { workspaceId, revision: row.revision, hasSnapshot: true, state: normalizeState(row.state) };
  }
  return { workspaceId, revision: row?.revision ?? 0, hasSnapshot: false, state: emptyState() };
}

function normalizeState(state: ClassroomState): ClassroomState {
  return normalizeClassroomState(state, state.uiLang);
}

export async function saveWorkspace(
  userId: string,
  workspaceId: string,
  revision: number,
  state: ClassroomState,
): Promise<{ ok: true; revision: number } | { ok: false; conflict: true; revision: number; state: ClassroomState }> {
  await assertWorkspaceOwner(userId, workspaceId);
  // Reject incomplete payloads before the transaction so a 500 projection cannot touch the snapshot.
  assertWorkspacePayload(state);
  const normalized = normalizeClassroomState(state, state.uiLang);
  const current = await loadWorkspace(userId, workspaceId);
  const snap = await entitlementsFor(userId);
  const classCap = Number(snap.capabilities["classes.create"]) || 20;
  if (normalized.classes.length > classCap) {
    if (normalized.classes.length > current.state.classes.length) {
      throw new Error("class-limit");
    }
  }
  const droppedAnswers = (current.state.quizReports ?? []).some((previous) => {
    const previousAnswers = previous.answers ?? [];
    if (!previousAnswers.length) return false;
    const incoming = (normalized.quizReports ?? []).find((report) => report.id === previous.id);
    if (!incoming) return false;
    return (incoming.answers ?? []).length < previousAnswers.length;
  });
  if (droppedAnswers) {
    throw new InvalidWorkspacePayloadError([{ path: "quizReports", code: "quiz-report-answers-dropped" }]);
  }
  return withTx(async (q) => {
    await assertIdsNotOwnedElsewhere(workspaceId, normalized, q);
    return writeWorkspaceSnapshot(q, userId, workspaceId, revision, normalized, "workspace.save");
  });
}

/**
 * The workspace row always exists, unlike the first snapshot. Every writer takes this lock before
 * touching workspace_snapshots. NO KEY UPDATE serializes writers but allows foreign-key checks.
 */
export async function lockWorkspace(q: typeof query, workspaceId: string): Promise<number> {
  const ws = await q<{ revision: number }>(
    "select revision from workspaces where id = $1 for no key update",
    [workspaceId],
  );
  return Number(ws.rows[0]?.revision ?? 0);
}

export async function writeWorkspaceSnapshot(
  q: typeof query,
  userId: string,
  workspaceId: string,
  revision: number,
  state: ClassroomState,
  action: string,
): Promise<{ ok: true; revision: number } | { ok: false; conflict: true; revision: number; state: ClassroomState }> {
  const initialRev = await lockWorkspace(q, workspaceId);
  const current = await q<{ revision: number; state: ClassroomState }>(
    "select revision, state from workspace_snapshots where workspace_id = $1 for update",
    [workspaceId],
  );
  const serverRev = current.rows[0]?.revision ?? 0;
  if (current.rows[0] && revision !== serverRev) {
    return { ok: false as const, conflict: true as const, revision: serverRev, state: current.rows[0].state };
  }
  // The first save must move past the revision clients received before any snapshot existed.
  const nextRev = current.rows[0] ? serverRev + 1 : Math.max(0, initialRev) + 1;
  await q(
    `insert into workspace_snapshots (workspace_id, revision, state, updated_at)
     values ($1,$2,$3,now())
     on conflict (workspace_id) do update set revision = $2, state = $3, updated_at = now()`,
    [workspaceId, nextRev, state],
  );
  await q("update workspaces set revision = $2, updated_at = now() where id = $1", [workspaceId, nextRev]);
  await projectState(q, workspaceId, userId, state);
  await q("insert into audit_events (actor_user_id, action, target, payload) values ($1,$2,$3,$4)", [
    userId,
    action,
    workspaceId,
    { revision: nextRev },
  ]);
  return { ok: true as const, revision: nextRev };
}

async function projectState(
  q: typeof query,
  workspaceId: string,
  userId: string,
  state: ClassroomState,
) {
  await q("delete from classes where workspace_id = $1", [workspaceId]);
  for (const cls of state.classes) {
    await q("insert into classes (id, workspace_id, name) values ($1,$2,$3)", [cls.id, workspaceId, cls.name]);
    for (const [i, student] of cls.students.entries()) {
      await q("insert into students (id, class_id, display_name, sort_order) values ($1,$2,$3,$4)", [
        student.id,
        cls.id,
        student.name,
        i,
      ]);
    }
    const books = state.books[cls.id] ?? [];
    for (const book of books) {
      await q(
        "insert into reading_books (id, class_id, title, author, pages, color, month, reader) values ($1,$2,$3,$4,$5,$6,$7,$8)",
        [book.id, cls.id, book.title, book.author, book.pages, book.color, book.month, book.reader],
      );
    }
    await q("insert into reading_goals (class_id, goal) values ($1,$2)", [cls.id, state.bookGoal[cls.id] ?? 25]);
    const seating = state.seating[cls.id];
    if (seating) {
      await q("insert into seating_layouts (class_id, cols, rows, desks) values ($1,$2,$3,$4)", [
        cls.id,
        seating.cols,
        seating.rows,
        JSON.stringify(seating.desks),
      ]);
    }
    const groups = state.groups?.[cls.id];
    const rules = state.groupRules?.[cls.id] ?? [];
    const rawSettings = state.groupSettings?.[cls.id] ?? {};
    // P0.4: stationPlans live in workspace_snapshots.state and must never mutate group_sets.settings
    const { stationPlan: _sp, stationPlans: _sps, ...settings } = rawSettings as Record<string, unknown>;
    if (groups || rules.length || Object.keys(settings).length) {
      await q("insert into group_sets (class_id, payload, rules, settings) values ($1,$2,$3,$4)", [
        cls.id,
        JSON.stringify(groups ?? []),
        JSON.stringify(rules),
        JSON.stringify(settings),
      ]);
    }
  }

  await q("delete from boards where workspace_id = $1", [workspaceId]);
  for (const board of state.boards) {
    await q("insert into boards (id, workspace_id, title, active_page) values ($1,$2,$3,$4)", [
      board.id,
      workspaceId,
      board.title,
      board.active,
    ]);
    for (const [pi, page] of board.pages.entries()) {
      await q("insert into board_pages (id, board_id, sort_order, background) values ($1,$2,$3,$4)", [
        page.id,
        board.id,
        pi,
        page.background,
      ]);
      for (const widget of page.widgets) {
        await q(
          "insert into board_widgets (id, page_id, type, x, y, w, h, z, data) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
          [widget.id, page.id, widget.type, Number(widget.x) || 0, Number(widget.y) || 0, Number(widget.w) || 240, Number(widget.h) || 140, Number.isFinite(widget.z) ? Math.round(widget.z) : 1, JSON.stringify(widget.data ?? {})],
        );
      }
    }
  }

  await q("delete from lessons where workspace_id = $1", [workspaceId]);
  for (const lesson of state.lessons) {
    await q("insert into lessons (id, workspace_id, title) values ($1,$2,$3)", [lesson.id, workspaceId, lesson.title]);
    for (const [i, step] of lesson.steps.entries()) {
      await q("insert into lesson_steps (id, lesson_id, sort_order, tool_id, title, minutes) values ($1,$2,$3,$4,$5,$6)", [
        step.id,
        lesson.id,
        i,
        step.toolId,
        step.title,
        step.minutes,
      ]);
    }
  }

  await q("delete from quizzes where workspace_id = $1", [workspaceId]);
  for (const quizItem of state.quizzes.filter((item) => !item.template)) {
    await q("insert into quizzes (id, workspace_id, title, template) values ($1,$2,$3,$4)", [
      quizItem.id,
      workspaceId,
      quizItem.title,
      Boolean(quizItem.template),
    ]);
    for (const [i, question] of quizItem.questions.entries()) {
      await q(
        "insert into quiz_questions (id, quiz_id, sort_order, prompt, options, correct, seconds) values ($1,$2,$3,$4,$5,$6,$7)",
        [question.id, quizItem.id, i, question.prompt, JSON.stringify(question.options), question.correct, question.seconds],
      );
    }
  }

  await q(
    `insert into preferences (user_id, theme, ui_lang, mode, payload)
     values ($1,$2,$3,$4,$5)
     on conflict (user_id) do update set theme = $2, ui_lang = $3, mode = $4, payload = $5`,
    [userId, state.theme, state.uiLang, state.mode, JSON.stringify({ weekPlan: state.weekPlan, writing: state.writing, teaching: state.teaching ?? null })],
  );
  await q("delete from favorites where user_id = $1", [userId]);
  for (const toolId of state.favorites) {
    await q("insert into favorites (user_id, tool_id) values ($1,$2)", [userId, toolId]);
  }
  await q(
    `insert into numio_configs (workspace_id, payload, updated_at)
     values ($1,$2,now())
     on conflict (workspace_id) do update set payload = $2, updated_at = now()`,
    [workspaceId, JSON.stringify(state.numio ?? {})],
  );

  await q("delete from normal_page_docs where workspace_id = $1", [workspaceId]);
  const book = state.normalPages;
  if (book) {
    for (const doc of book.docs ?? []) {
      await q(
        `insert into normal_page_docs (id, workspace_id, class_id, title, body, rule_id, created_at, updated_at)
         values ($1,$2,$3,$4,$5,$6,to_timestamp($7/1000.0),to_timestamp($8/1000.0))`,
        [doc.id, workspaceId, doc.classId, doc.title, doc.text, book.ruleId, doc.createdAt, doc.updatedAt],
      );
    }
    for (const doc of book.trash ?? []) {
      await q(
        `insert into normal_page_docs (id, workspace_id, class_id, title, body, rule_id, created_at, updated_at, deleted_at)
         values ($1,$2,$3,$4,$5,$6,to_timestamp($7/1000.0),to_timestamp($8/1000.0), now())`,
        [doc.id, workspaceId, doc.classId, doc.title, doc.text, book.ruleId, doc.createdAt, doc.updatedAt],
      );
    }
  }

  await q("delete from walls where workspace_id = $1", [workspaceId]);
  const wallId = `wall_${workspaceId}`;
  await q("insert into walls (id, workspace_id, title) values ($1,$2,'Klassevæg')", [wallId, workspaceId]);
  for (const note of [...(state.wallApproved ?? []), ...(state.wallRejected ?? [])]) {
    await q("insert into wall_notes (id, wall_id, text, color, author, status) values ($1,$2,$3,$4,$5,$6)", [
      note.id,
      wallId,
      note.text,
      note.color,
      note.author,
      note.status,
    ]);
  }
}

export async function exportUserData(userId: string) {
  const workspaces = await query("select id, title, revision, updated_at from workspaces where owner_user_id = $1", [userId]);
  const snapshots = await query(
    `select s.workspace_id, s.revision, s.state, s.updated_at
     from workspace_snapshots s
     join workspaces w on w.id = s.workspace_id
     where w.owner_user_id = $1`,
    [userId],
  );
  return { exportedAt: new Date().toISOString(), workspaces: workspaces.rows, snapshots: snapshots.rows };
}
