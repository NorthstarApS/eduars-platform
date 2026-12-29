import { applyRemoteCommand, parseRemoteCommand, remoteView, InvalidRemoteCommandError } from "../lib/classroom/teacher-remote";
import { query } from "./db.server";
import { loadWorkspace, saveWorkspace } from "./workspace.server";

export async function remoteStateFor(userId: string, workspaceId: string) {
  const loaded = await loadWorkspace(userId, workspaceId);
  const cursor = await query<{ seq: number }>(
    "select seq from teacher_remote_cursors where workspace_id = $1 and owner_user_id = $2",
    [workspaceId, userId],
  );
  return {
    ok: true as const,
    workspaceId,
    revision: loaded.revision,
    seq: cursor.rows[0]?.seq ?? 0,
    view: remoteView(loaded.state),
  };
}

export async function applyRemoteCommandFor(userId: string, workspaceId: string, payload: unknown) {
  const command = parseRemoteCommand(payload);
  const loaded = await loadWorkspace(userId, workspaceId);
  const next = applyRemoteCommand(loaded.state, command);
  const saved = await saveWorkspace(userId, workspaceId, loaded.revision, next);
  if (!saved.ok) {
    return { ok: false as const, conflict: true as const, revision: saved.revision };
  }
  const cursor = await query<{ seq: number }>(
    `insert into teacher_remote_cursors (workspace_id, owner_user_id, seq, last_command, updated_at)
     values ($1,$2,1,$3,now())
     on conflict (workspace_id) do update
       set seq = teacher_remote_cursors.seq + 1,
           last_command = excluded.last_command,
           owner_user_id = excluded.owner_user_id,
           updated_at = now()
     returning seq`,
    [workspaceId, userId, command],
  );
  const after = await loadWorkspace(userId, workspaceId);
  return {
    ok: true as const,
    revision: saved.revision,
    seq: cursor.rows[0]?.seq ?? 1,
    view: remoteView(after.state),
  };
}

export { InvalidRemoteCommandError };
