import type { ClassroomState } from "../lib/classroom/storage";
import { collectObjectIds, validateClassroomReferences } from "../lib/classroom/guest-migrate";
import { query } from "./db.server";

type QueryFn = typeof query;

export async function assertClassroomIntegrity(workspaceId: string, state: ClassroomState, q: QueryFn = query) {
  const errors = validateClassroomReferences(state);
  if (errors.length) {
    const err = new Error("invalid-references");
    (err as Error & { details: string[] }).details = errors;
    throw err;
  }
  await assertIdsNotOwnedElsewhere(workspaceId, state, q);
}

export async function assertIdsNotOwnedElsewhere(workspaceId: string, state: ClassroomState, q: QueryFn = query) {
  const ids = collectObjectIds(state).filter(Boolean);
  if (!ids.length) return;
  const checks: Array<{ sql: string; params: unknown[] }> = [
    {
      sql: "select id from classes where id = any($1::text[]) and workspace_id <> $2",
      params: [ids, workspaceId],
    },
    {
      sql: `select s.id from students s join classes c on c.id = s.class_id where s.id = any($1::text[]) and c.workspace_id <> $2`,
      params: [ids, workspaceId],
    },
    {
      sql: "select id from boards where id = any($1::text[]) and workspace_id <> $2",
      params: [ids, workspaceId],
    },
    {
      sql: `select p.id from board_pages p join boards b on b.id = p.board_id where p.id = any($1::text[]) and b.workspace_id <> $2`,
      params: [ids, workspaceId],
    },
    {
      sql: `select w.id from board_widgets w join board_pages p on p.id = w.page_id join boards b on b.id = p.board_id where w.id = any($1::text[]) and b.workspace_id <> $2`,
      params: [ids, workspaceId],
    },
    {
      sql: "select id from lessons where id = any($1::text[]) and workspace_id <> $2",
      params: [ids, workspaceId],
    },
    {
      sql: `select s.id from lesson_steps s join lessons l on l.id = s.lesson_id where s.id = any($1::text[]) and l.workspace_id <> $2`,
      params: [ids, workspaceId],
    },
    {
      sql: "select id from quizzes where id = any($1::text[]) and workspace_id <> $2",
      params: [ids, workspaceId],
    },
    {
      sql: `select q.id from quiz_questions q join quizzes z on z.id = q.quiz_id where q.id = any($1::text[]) and z.workspace_id <> $2`,
      params: [ids, workspaceId],
    },
    {
      sql: "select id from normal_page_docs where id = any($1::text[]) and workspace_id <> $2",
      params: [ids, workspaceId],
    },
    {
      sql: `select b.id from reading_books b join classes c on c.id = b.class_id where b.id = any($1::text[]) and c.workspace_id <> $2`,
      params: [ids, workspaceId],
    },
  ];
  for (const check of checks) {
    const found = await q<{ id: string }>(check.sql, check.params);
    if (found.rowCount) throw new Error("foreign-reference");
  }
}

export async function guestPayloadPointsElsewhere(workspaceId: string, state: ClassroomState, q: QueryFn = query) {
  try {
    await assertIdsNotOwnedElsewhere(workspaceId, state, q);
    return false;
  } catch (error) {
    if (error instanceof Error && error.message === "foreign-reference") return true;
    throw error;
  }
}
