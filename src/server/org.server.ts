import { query, withTx } from "./db.server";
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

/**
 * Turns open invites into memberships for the confirmed owner of the invited address.
 * Runs when the invited person uses organizations, never while the admin is waiting for an answer.
 */
async function acceptInvites(userId: string) {
  const open = await query(
    `select 1 from organization_invites i join "user" u on lower(u.email) = i.email
     where u.id = $1 and u."emailVerified" and i.accepted_at is null limit 1`,
    [userId],
  );
  if (!open.rowCount) return;
  await withTx(async (q) => {
    const accepted = await q<{ organization_id: string }>(
      `update organization_invites i set accepted_at = now() from "user" u
       where u.id = $1 and u."emailVerified" and lower(u.email) = i.email and i.accepted_at is null
       returning i.organization_id`,
      [userId],
    );
    for (const { organization_id } of accepted.rows) {
      await q("insert into memberships (id, user_id, organization_id) values ($1,$2,$3) on conflict do nothing", [
        uid("mem"),
        userId,
        organization_id,
      ]);
      await q(
        `insert into membership_roles (membership_id, role)
         select m.id, r.role from memberships m cross join (values ('teacher'), ('institution_member')) as r(role)
         where m.user_id = $1 and m.organization_id = $2 on conflict do nothing`,
        [userId, organization_id],
      );
    }
  });
}

export async function listOrgsFor(userId: string) {
  await acceptInvites(userId);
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

/**
 * Always records an invite and never looks the address up, so neither the answer, the response time
 * nor the member limit tells the admin whether the address has an account.
 */
export async function addMemberByEmail(actorId: string, orgId: string, email: string) {
  if (!(await isAdmin(actorId, orgId))) return { ok: false as const, error: "forbidden" as const };
  const address = email.trim().toLowerCase();
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(address)) return { ok: false as const, error: "invalid-email" as const };
  const snap = await entitlementsFor(actorId);
  const cap = Math.max(4, Math.min(Number(snap.capabilities["classes.create"]) || 20, 12));
  return withTx(async (q) => {
    await q("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`org-members:${orgId}`]);
    const count = await q<{ n: number }>(
      `select (select count(*) from memberships where organization_id = $1)::int
            + (select count(*) from organization_invites where organization_id = $1 and accepted_at is null)::int as n`,
      [orgId],
    );
    if (count.rows[0].n >= cap) return { ok: false as const, error: "member-limit" as const };
    await q(
      `insert into organization_invites (organization_id, email, invited_by) values ($1,$2,$3)
       on conflict (organization_id, email) do nothing`,
      [orgId, address, actorId],
    );
    await q("insert into audit_events (actor_user_id, action, target) values ($1,'org.invite',$2)", [actorId, orgId]);
    return { ok: true as const };
  });
}

export async function shareResource(actorId: string, orgId: string, title: string, kind: string, payload: unknown) {
  await acceptInvites(actorId);
  if (!(await membership(actorId, orgId))) return { ok: false as const, error: "forbidden" as const };
  const id = uid("share");
  await query(
    "insert into shared_resources (id, organization_id, owner_user_id, title, kind, payload) values ($1,$2,$3,$4,$5,$6)",
    [id, orgId, actorId, title, kind, payload ?? {}],
  );
  return { ok: true as const, id };
}

export async function listShared(actorId: string, orgId: string) {
  await acceptInvites(actorId);
  if (!(await membership(actorId, orgId))) return { ok: false as const, error: "forbidden" as const };
  const res = await query("select id, title, kind, owner_user_id, created_at from shared_resources where organization_id = $1 order by created_at", [
    orgId,
  ]);
  return { ok: true as const, resources: res.rows };
}
