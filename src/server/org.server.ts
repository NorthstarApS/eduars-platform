import { query } from "./db.server";
import { uid } from "../lib/classroom/id";
import { entitlementsFor } from "./entitlements.server";

export async function createSchoolOrg(userId: string, name: string) {
  const orgId = uid("org");
  const membershipId = uid("mem");
  await query("insert into organizations (id, name, kind) values ($1,$2,'school')", [orgId, name.trim() || "Skole"]);
  await query("insert into memberships (id, user_id, organization_id) values ($1,$2,$3)", [membershipId, userId, orgId]);
  await query("insert into membership_roles (membership_id, role) values ($1,'institution_admin')", [membershipId]);
  await query("insert into membership_roles (membership_id, role) values ($1,'teacher')", [membershipId]);
  await query("insert into audit_events (actor_user_id, action, target) values ($1,'org.create',$2)", [userId, orgId]);
  return orgId;
}

export async function listOrgsFor(userId: string) {
  const res = await query<{ id: string; name: string; kind: string; role: string }>(
    `select o.id, o.name, o.kind, r.role
     from memberships m
     join organizations o on o.id = m.organization_id
     join membership_roles r on r.membership_id = m.id
     where m.user_id = $1
     order by o.created_at`,
    [userId],
  );
  return res.rows;
}

async function membership(userId: string, orgId: string) {
  const res = await query<{ id: string }>("select id from memberships where user_id = $1 and organization_id = $2", [userId, orgId]);
  return res.rows[0] ?? null;
}

async function isAdmin(userId: string, orgId: string) {
  const res = await query(
    `select 1 from memberships m
     join membership_roles r on r.membership_id = m.id
     where m.user_id = $1 and m.organization_id = $2 and r.role in ('institution_admin','platform_admin')`,
    [userId, orgId],
  );
  return Boolean(res.rowCount);
}

export async function addMemberByEmail(actorId: string, orgId: string, email: string) {
  if (!(await isAdmin(actorId, orgId))) return { ok: false as const, error: "forbidden" as const };
  const snap = await entitlementsFor(actorId);
  const cap = Number(snap.capabilities["classes.create"]) || 20;
  const count = await query<{ n: string }>("select count(*)::text as n from memberships where organization_id = $1", [orgId]);
  if (Number(count.rows[0]?.n ?? 0) >= Math.max(4, Math.min(cap, 12))) {
    return { ok: false as const, error: "member-limit" as const };
  }
  const user = await query<{ id: string }>('select id from "user" where email = $1', [email]);
  if (!user.rows[0]) return { ok: false as const, error: "missing-user" as const };
  const membershipId = uid("mem");
  await query("insert into memberships (id, user_id, organization_id) values ($1,$2,$3) on conflict do nothing", [
    membershipId,
    user.rows[0].id,
    orgId,
  ]);
  const mem = await membership(user.rows[0].id, orgId);
  if (mem) {
    await query("insert into membership_roles (membership_id, role) values ($1,'teacher') on conflict do nothing", [mem.id]);
    await query("insert into membership_roles (membership_id, role) values ($1,'institution_member') on conflict do nothing", [mem.id]);
  }
  return { ok: true as const };
}

export async function shareResource(actorId: string, orgId: string, title: string, kind: string, payload: unknown) {
  if (!(await membership(actorId, orgId))) return { ok: false as const, error: "forbidden" as const };
  const id = uid("share");
  await query(
    "insert into shared_resources (id, organization_id, owner_user_id, title, kind, payload) values ($1,$2,$3,$4,$5,$6)",
    [id, orgId, actorId, title, kind, payload ?? {}],
  );
  return { ok: true as const, id };
}

export async function listShared(actorId: string, orgId: string) {
  if (!(await membership(actorId, orgId))) return { ok: false as const, error: "forbidden" as const };
  const res = await query("select id, title, kind, owner_user_id, created_at from shared_resources where organization_id = $1 order by created_at", [
    orgId,
  ]);
  return { ok: true as const, resources: res.rows };
}
