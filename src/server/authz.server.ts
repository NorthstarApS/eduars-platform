import { query } from "./db.server";
import { uid } from "../lib/classroom/id";

export const ROLES = [
  "guest",
  "teacher",
  "parent",
  "student",
  "institution_member",
  "institution_admin",
  "content_creator",
  "platform_admin",
] as const;
export type Role = (typeof ROLES)[number];

export async function ensurePersonalWorkspace(userId: string, displayName: string) {
  const existing = await query<{ id: string }>("select id from workspaces where owner_user_id = $1 and kind = 'teacher' limit 1", [userId]);
  if (existing.rows[0]) return existing.rows[0].id;

  const orgId = uid("org");
  const membershipId = uid("mem");
  const workspaceId = uid("ws");
  await query("insert into organizations (id, name, kind) values ($1,$2,'personal')", [orgId, `${displayName}s rum`]);
  await query("insert into memberships (id, user_id, organization_id) values ($1,$2,$3)", [membershipId, userId, orgId]);
  await query("insert into membership_roles (membership_id, role) values ($1,'teacher')", [membershipId]);
  await query(
    "insert into workspaces (id, owner_user_id, organization_id, kind, title) values ($1,$2,$3,'teacher',$4)",
    [workspaceId, userId, orgId, "Mit undervisningsrum"],
  );
  await query(
    "insert into entitlements (id, subject_type, subject_id, source, status) values ($1,'user',$2,'free','active')",
    [uid("ent"), userId],
  );
  await query("insert into preferences (user_id) values ($1) on conflict do nothing", [userId]);
  await query("insert into audit_events (actor_user_id, action, target) values ($1,'workspace.create',$2)", [userId, workspaceId]);
  return workspaceId;
}

export async function rolesFor(userId: string): Promise<Role[]> {
  const res = await query<{ role: Role }>(
    `select distinct r.role
     from memberships m
     join membership_roles r on r.membership_id = m.id
     where m.user_id = $1`,
    [userId],
  );
  return res.rows.map((r) => r.role);
}

export async function assertWorkspaceOwner(userId: string, workspaceId: string) {
  const res = await query<{ owner_user_id: string }>("select owner_user_id from workspaces where id = $1", [workspaceId]);
  const row = res.rows[0];
  if (!row) throw new Error("missing-workspace");
  if (row.owner_user_id !== userId) throw new Error("forbidden");
}

export async function teacherWorkspaceId(userId: string) {
  const res = await query<{ id: string }>("select id from workspaces where owner_user_id = $1 and kind = 'teacher' limit 1", [userId]);
  return res.rows[0]?.id ?? null;
}
