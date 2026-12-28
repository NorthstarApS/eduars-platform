import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { emptyState, normalizeClassroomState, type ClassroomState } from "../src/lib/classroom/storage.ts";
import { defaultResolutions, inventoryGuestMaterials } from "../src/lib/classroom/guest-migrate.ts";
import { applyWorkspaceSaveOutcome } from "../src/lib/classroom/workspace-conflict.ts";

process.env.EDUARS_MAIL_TRANSPORT = "local";
delete process.env.EDUARS_TRUST_PROXY;

const { ensurePersonalWorkspace } = await import("../src/server/authz.server.ts");
const { getPool, query } = await import("../src/server/db.server.ts");
const { loadWorkspace, saveWorkspace } = await import("../src/server/workspace.server.ts");
const { migrateGuestWorkspace, previewGuestMigration } = await import("../src/server/guest-migrate.server.ts");
const { auth, handleAuthRequest } = await import("../src/server/auth.server.ts");
const { __resetRateLimitForTests } = await import("../src/server/rate-limit.server.ts");

const run = randomUUID().slice(0, 8);
let seq = 0;
const users: string[] = [];

async function account() {
  const id = `p2first_${run}_${++seq}`;
  users.push(id);
  await query(
    'insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$1,$2,true,now(),now())',
    [id, id + "@example.test"],
  );
  const ws = await ensurePersonalWorkspace(id, "Testlærer");
  return { id, ws };
}

function content(name: string): ClassroomState {
  return { ...emptyState("da"), classes: [{ id: `cls_${run}_${++seq}`, name, students: [] }] };
}
const names = (s: ClassroomState) => s.classes.map((c) => c.name).sort();

async function stored(ws: string) {
  const r = await query<{ revision: number; state: ClassroomState }>(
    "select revision, state from workspace_snapshots where workspace_id = $1",
    [ws],
  );
  return r.rows[0];
}

/** Holds the workspace row until every operation is waiting in PostgreSQL, then releases them together. */
async function simultaneously<T>(ws: string, operations: Array<() => Promise<T>>): Promise<T[]> {
  const blocker = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await blocker.connect();
  let pending: Promise<T[]> | undefined;
  try {
    await blocker.query("begin");
    await blocker.query("select id from workspaces where id = $1 for no key update", [ws]);
    pending = Promise.all(operations.map((op) => op()));
    pending.catch(() => {});
    const deadline = Date.now() + 10_000;
    for (;;) {
      // pg_locks is live; pg_stat_activity can be cached inside the blocking transaction.
      const r = await blocker.query<{ n: number }>(
        `select count(distinct l.pid)::int as n
           from pg_locks l
           join pg_locks held on held.pid = l.pid and held.granted and held.locktype = 'relation'
          where not l.granted and held.relation = 'workspaces'::regclass
            and held.database = (select oid from pg_database where datname = current_database())`,
      );
      if (r.rows[0].n >= operations.length) break;
      if (Date.now() > deadline) throw new Error(`expected ${operations.length} blocked writers, got ${r.rows[0].n}`);
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await blocker.query("commit");
    return await pending;
  } finally {
    await blocker.query("rollback").catch(() => {});
    await blocker.end();
    if (pending) await pending.catch(() => {});
  }
}

function guestInput(guest: ClassroomState, revision: number, accountState: ClassroomState = emptyState("da")) {
  return {
    idempotencyKey: `guest-${run}-${++seq}`,
    revision,
    guestState: guest,
    resolutions: defaultResolutions(inventoryGuestMaterials(accountState, guest), "all"),
  };
}

test.after(async () => {
  delete process.env.EDUARS_TRUST_PROXY;
  __resetRateLimitForTests();
  for (const id of users) {
    await query("delete from workspaces where owner_user_id = $1", [id]);
    await query('delete from "user" where id = $1', [id]);
  }
  await (auth.options.database as pg.Pool).end();
  await getPool().end();
});

test("P2 first save (PostgreSQL): a stale second first save conflicts and keeps the first content", async () => {
  const a = await account();
  const [tabA, tabB] = await Promise.all([loadWorkspace(a.id, a.ws), loadWorkspace(a.id, a.ws)]);
  assert.equal(tabA.hasSnapshot, false);
  assert.equal(tabA.revision, 1);
  assert.equal(tabB.revision, 1);

  const first = content("Fane A");
  const second = content("Fane B");
  const savedA = await saveWorkspace(a.id, a.ws, tabA.revision, first);
  assert.equal(savedA.ok, true);
  assert.notEqual(savedA.revision, tabA.revision);

  const savedB = await saveWorkspace(a.id, a.ws, tabB.revision, second);
  assert.equal(savedB.ok, false);
  if (savedB.ok) throw new Error("expected conflict");
  assert.equal(savedB.conflict, true);
  assert.equal(savedB.revision, savedA.revision);
  assert.deepEqual(names(savedB.state), ["Fane A"]);

  const row = await stored(a.ws);
  assert.deepEqual(names(row.state), ["Fane A"]);
  assert.equal(row.revision, savedA.revision);
  const audit = await query("select 1 from audit_events where target = $1 and action = 'workspace.save'", [a.ws]);
  assert.equal(audit.rowCount, 1, "a rejected save writes no audit event");

  const memory = new Map<string, string>();
  const outcome = applyWorkspaceSaveOutcome({
    ownerKey: a.id,
    localState: second,
    localRevision: tabB.revision,
    response: { ok: false, conflict: true, revision: savedB.revision, stateJson: JSON.stringify(savedB.state) },
    storage: {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
      removeItem: (k) => void memory.delete(k),
    },
  });
  assert.equal(outcome.kind, "conflict");

  const resolved = await saveWorkspace(a.id, a.ws, savedB.revision, second);
  assert.equal(resolved.ok, true, "the teacher can resolve the conflict with the returned revision");
});

test("P2 first save (PostgreSQL): truly concurrent first saves produce exactly one winner", async () => {
  const a = await account();
  const loaded = await loadWorkspace(a.id, a.ws);
  const states = Array.from({ length: 5 }, (_, i) => content(`Samtidig ${i}`));
  const results = await simultaneously(
    a.ws,
    states.map((s) => () => saveWorkspace(a.id, a.ws, loaded.revision, s)),
  );
  const winners = results.flatMap((r, i) => (r.ok ? [i] : []));
  assert.equal(winners.length, 1);
  const winner = winners[0];
  const row = await stored(a.ws);
  assert.deepEqual(names(row.state), names(states[winner]));
  assert.equal(row.revision, results[winner].revision);
  for (const r of results) {
    if (!r.ok) {
      assert.equal(r.conflict, true);
      assert.equal(r.revision, row.revision);
      assert.deepEqual(names(r.state), names(states[winner]));
    }
  }
  const classes = await query<{ name: string }>("select name from classes where workspace_id = $1", [a.ws]);
  assert.deepEqual(classes.rows.map((c) => c.name), names(states[winner]));
});

test("P2 first save (PostgreSQL): single-tab autosave and existing workspaces keep working", async () => {
  const a = await account();
  let revision = (await loadWorkspace(a.id, a.ws)).revision;
  for (let i = 0; i < 3; i++) {
    const saved = await saveWorkspace(a.id, a.ws, revision, content(`Autogem ${i}`));
    assert.equal(saved.ok, true);
    assert.equal(saved.revision, revision + 1);
    revision = saved.revision;
    const loaded = await loadWorkspace(a.id, a.ws);
    assert.equal(loaded.hasSnapshot, true);
    assert.equal(loaded.revision, revision);
  }

  // A workspace saved before this fix: its first snapshot was stored as revision 1.
  const legacy = await account();
  const old = normalizeClassroomState(content("Eksisterende"), "da");
  await query("insert into workspace_snapshots (workspace_id, revision, state) values ($1,1,$2)", [legacy.ws, old]);
  const loaded = await loadWorkspace(legacy.id, legacy.ws);
  assert.equal(loaded.revision, 1);
  assert.deepEqual(names(loaded.state), ["Eksisterende"]);
  const saved = await saveWorkspace(legacy.id, legacy.ws, loaded.revision, content("Eksisterende ændret"));
  assert.deepEqual(saved, { ok: true, revision: 2 });
  const stale = await saveWorkspace(legacy.id, legacy.ws, 1, content("Forældet"));
  assert.equal(stale.ok, false);
  assert.deepEqual(names((await stored(legacy.ws)).state), ["Eksisterende ændret"]);

  // Older API callers may still create the first snapshot with revision 0.
  const zero = await account();
  assert.equal((await saveWorkspace(zero.id, zero.ws, 0, content("Ældre klient"))).ok, true);
  assert.equal((await saveWorkspace(zero.id, zero.ws, 0, content("Gentaget"))).ok, false);
});

test("P2 first save (PostgreSQL): guest migration works on new and existing workspaces and is idempotent", async () => {
  const a = await account();
  const loaded = await loadWorkspace(a.id, a.ws);
  const input = guestInput(content("Gæsteklasse"), loaded.revision);
  const [m1, m2] = await simultaneously(a.ws, [
    () => migrateGuestWorkspace(a.id, a.ws, input),
    () => migrateGuestWorkspace(a.id, a.ws, input),
  ]);
  assert.equal(m1.ok, true);
  assert.equal(m2.ok, true);
  if (!m1.ok || !m2.ok) throw new Error("expected migration");
  assert.deepEqual([m1.idempotent, m2.idempotent].sort(), [false, true]);
  assert.deepEqual(names((await stored(a.ws)).state), ["Gæsteklasse"]);

  const stale = await saveWorkspace(a.id, a.ws, loaded.revision, content("Forældet fane"));
  assert.equal(stale.ok, false);

  const current = await loadWorkspace(a.id, a.ws);
  const more = await migrateGuestWorkspace(a.id, a.ws, guestInput(content("Endnu en gæsteklasse"), current.revision, current.state));
  assert.equal(more.ok, true);
  assert.deepEqual(names((await stored(a.ws)).state), ["Endnu en gæsteklasse", "Gæsteklasse"]);

  const previewOnly = await account();
  const guest = content("Fra forhåndsvisning");
  const preview = await previewGuestMigration(previewOnly.id, previewOnly.ws, guest);
  assert.equal(preview.revision, 0);
  const migrated = await migrateGuestWorkspace(previewOnly.id, previewOnly.ws, guestInput(guest, preview.revision));
  assert.equal(migrated.ok, true);
});

test("P2 first save (PostgreSQL): guest migration racing a first save never overwrites the winner", async () => {
  const a = await account();
  const loaded = await loadWorkspace(a.id, a.ws);
  const input = guestInput(content("Gæst"), loaded.revision);
  const results = await simultaneously<any>(a.ws, [
    () => saveWorkspace(a.id, a.ws, loaded.revision, content("Gemt")),
    () => migrateGuestWorkspace(a.id, a.ws, input),
  ]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  const loser = results.find((r) => !r.ok);
  assert.equal(loser.conflict, true);
  assert.deepEqual(names((await stored(a.ws)).state), results[0].ok ? ["Gemt"] : ["Gæst"]);

  // Existing snapshot: both writers take the workspace lock first, so neither deadlocks.
  const current = await loadWorkspace(a.id, a.ws);
  const again = await simultaneously<any>(a.ws, [
    () => migrateGuestWorkspace(a.id, a.ws, guestInput(content("Gæst 2"), current.revision, current.state)),
    () => saveWorkspace(a.id, a.ws, current.revision, content("Gemt 2")),
  ]);
  assert.equal(again.filter((r) => r.ok).length, 1);
});

const base = process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:4177";
function reset(body: Record<string, unknown>, ip?: string, suffix = "") {
  return handleAuthRequest(
    new Request(`${base}/api/auth/reset-password${suffix}`, {
      method: "POST",
      headers: { origin: base, "content-type": "application/json", ...(ip ? { "x-real-ip": ip } : {}) },
      body: JSON.stringify({ newPassword: "syntetisk-ny-kode-1", ...body }),
    }),
  );
}

test("P2 reset-password: repeated submissions of one token are limited without a trusted proxy", async () => {
  __resetRateLimitForTests();
  delete process.env.EDUARS_TRUST_PROXY;
  const token = `token-${run}-one`;
  for (let i = 0; i < 10; i++) {
    const res = await reset({ token }, `198.51.100.${i + 1}`);
    assert.equal(res.status, 400);
  }
  const limited = await reset({ token }, "203.0.113.1");
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);

  // The same token sent in the query string uses the same limit.
  assert.equal((await reset({}, undefined, `?token=${token}`)).status, 429);
  // Another teacher is unaffected.
  assert.equal((await reset({ token: `token-${run}-other` })).status, 400);
});

test("P2 reset-password: a school behind one IP can reset many passwords, while floods are stopped", async () => {
  __resetRateLimitForTests();
  process.env.EDUARS_TRUST_PROXY = "x-real-ip";
  try {
    for (let i = 0; i < 60; i++) {
      assert.equal((await reset({ token: `school-${run}-${i}` }, "192.0.2.10")).status, 400);
    }
    assert.equal((await reset({ token: `school-${run}-flood` }, "192.0.2.10")).status, 429);
    assert.equal((await reset({ token: `school-${run}-elsewhere` }, "192.0.2.11")).status, 400);
  } finally {
    delete process.env.EDUARS_TRUST_PROXY;
    __resetRateLimitForTests();
  }
});
