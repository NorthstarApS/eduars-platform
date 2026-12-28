import assert from "node:assert/strict";
import test from "node:test";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { entitlementsFor } from "../src/server/entitlements.server.ts";
import { addMemberByEmail, createSchoolOrg, listOrgsFor, listShared } from "../src/server/org.server.ts";
import { claimGrant, handleSkoleAbcEvent, parseSkoleAbcEvent, type SkoleAbcEvent } from "../src/server/skoleabc.server.ts";
import { loadWorkspace } from "../src/server/workspace.server.ts";

process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET ||= "synthetic-test-secret";
const run = Date.now();
let n = 0;

async function user(name: string, verified = true) {
  const id = `p2acc_${name}_${run}`;
  const email = `${id}@example.test`;
  await query('insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$1,$2,$3,now(),now())', [id, email, verified]);
  return { id, email };
}
const event = (type: SkoleAbcEvent["type"], productCode: string, extra: Partial<SkoleAbcEvent> = {}): SkoleAbcEvent => ({
  id: `p2evt_${run}_${++n}`,
  type,
  productCode,
  occurredAt: new Date().toISOString(),
  ...extra,
});
async function buy(product: string, extra: Partial<SkoleAbcEvent>) {
  const res = await handleSkoleAbcEvent(event("purchase.completed", product, extra));
  return ("claimToken" in res && res.claimToken) || "";
}
const hasAccess = async (id: string) => (await entitlementsFor(id)).capabilities["product.skoleabc"] === true;
const outcome = async (e: SkoleAbcEvent) => {
  const res = await handleSkoleAbcEvent(e);
  return "outcome" in res ? res.outcome : "duplicate";
};

test.after(async () => {
  await query('delete from "user" where id like $1', [`p2acc_%_${run}`]);
  await getPool().end();
});

test("P2 SkoleABC: refunding one order leaves the other buyers alone", async () => {
  const product = `p2-order-${run}`;
  const [a, b, c] = [await user("ordA"), await user("ordB"), await user("ordC")];
  await claimGrant(a.id, await buy(product, { orderId: "1001" }));
  await claimGrant(b.id, await buy(product, { orderId: "1002" }));
  await claimGrant(c.id, await buy(product, {}));
  assert.equal(await outcome(event("purchase.refunded", product, { orderId: "1001" })), "revoked");
  assert.deepEqual([await hasAccess(a.id), await hasAccess(b.id), await hasAccess(c.id)], [false, true, true]);
});

test("P2 SkoleABC: a buyer with two orders only loses the refunded one", async () => {
  const product = `p2-two-${run}`;
  const a = await user("two");
  await claimGrant(a.id, await buy(product, { orderId: "1", email: a.email }));
  await claimGrant(a.id, await buy(product, { orderId: "2", email: a.email }));
  assert.equal(await outcome(event("purchase.refunded", product, { email: a.email })), "unmatched", "e-mail alone is ambiguous");
  await outcome(event("purchase.refunded", product, { orderId: "1" }));
  assert.equal(await hasAccess(a.id), true);
  await outcome(event("purchase.cancelled", product, { orderId: "2" }));
  assert.equal(await hasAccess(a.id), false);
});

test("P2 SkoleABC: an event without a safe match revokes nobody", async () => {
  const product = `p2-unmatched-${run}`;
  const a = await user("safe");
  await claimGrant(a.id, await buy(product, { orderId: "77", email: a.email }));
  for (const extra of [{}, { orderId: "78" }, { email: "someone-else@example.test" }, { orderId: "78", email: a.email }]) {
    assert.equal(await outcome(event("purchase.refunded", product, extra)), "unmatched", JSON.stringify(extra));
  }
  assert.equal(await outcome(event("purchase.refunded", `${product}-x`, { orderId: "77" })), "unmatched");
  assert.equal(await hasAccess(a.id), true);
});

test("P2 SkoleABC: e-mail is enough when the buyer has exactly one purchase", async () => {
  const product = `p2-mail-${run}`;
  const [a, b] = [await user("mailA"), await user("mailB")];
  await claimGrant(a.id, await buy(product, { email: a.email.toUpperCase() }));
  await claimGrant(b.id, await buy(product, { email: b.email }));
  assert.equal(await outcome(event("purchase.refunded", product, { email: a.email })), "revoked");
  assert.deepEqual([await hasAccess(a.id), await hasAccess(b.id)], [false, true]);
});

test("P2 SkoleABC: a refund that arrives before its purchase still counts", async () => {
  const product = `p2-early-${run}`;
  assert.equal(await outcome(event("purchase.refunded", product, { orderId: "5" })), "unmatched");
  const late = await handleSkoleAbcEvent(event("purchase.completed", product, { orderId: "5" }));
  assert.equal("claimToken" in late, false);
  assert.ok(await buy(product, { orderId: "6" }), "other orders are not affected");
});

test("P2 SkoleABC: redelivery of an event is safe and returns the same claim token", async () => {
  const product = `p2-dup-${run}`;
  const purchase = event("purchase.completed", product, { orderId: "9" });
  const results = await Promise.all(Array.from({ length: 4 }, () => handleSkoleAbcEvent(purchase)));
  assert.equal(results.filter((r) => !r.duplicate).length, 1);
  assert.equal(new Set(results.map((r) => ("claimToken" in r ? r.claimToken : null))).size, 1);
  const grants = await query("select 1 from product_grants where product_code = $1", [product]);
  assert.equal(grants.rowCount, 1);
});

test("P2 SkoleABC: simultaneous claims give access to one user and import the pack once", async () => {
  const token = await buy(`p2-race-${run}`, { orderId: "1" });
  const users = await Promise.all(["r1", "r2", "r3", "r4"].map((name) => user(name)));
  const results = await Promise.all(users.map((u) => claimGrant(u.id, token)));
  assert.equal(results.filter((r) => r.ok).length, 1);
  const access = await Promise.all(users.map((u) => hasAccess(u.id)));
  assert.equal(access.filter(Boolean).length, 1);

  const winner = users[results.findIndex((r) => r.ok)];
  assert.equal((await claimGrant(winner.id, token)).ok, true, "the owner may retry");
  const ents = await query("select 1 from entitlements where subject_id = $1 and source = 'skoleabc_access'", [winner.id]);
  assert.equal(ents.rowCount, 1);
  const ws = await ensurePersonalWorkspace(winner.id, "x");
  const titles = (await loadWorkspace(winner.id, ws)).state.lessons.map((l) => l.title);
  assert.ok(titles.length > 0);
  assert.equal(new Set(titles).size, titles.length);
});

test("P2 SkoleABC: malformed events are rejected", () => {
  assert.equal(parseSkoleAbcEvent("not json"), null);
  assert.equal(parseSkoleAbcEvent("null"), null);
  assert.equal(parseSkoleAbcEvent(JSON.stringify({ id: "1", type: "purchase.unknown", productCode: "x" })), null);
  assert.equal(parseSkoleAbcEvent(JSON.stringify({ id: "1", type: "purchase.refunded", productCode: "x", orderId: 5 })), null);
  assert.ok(parseSkoleAbcEvent(JSON.stringify({ id: "1", type: "purchase.refunded", productCode: "x", orderId: "5" })));
});

test("P2 access: parallel first requests create one workspace", async () => {
  const a = await user("ws");
  const ids = await Promise.all(Array.from({ length: 6 }, () => ensurePersonalWorkspace(a.id, "Test")));
  assert.equal(new Set(ids).size, 1);
});

test("P2 access: inviting a teacher does not reveal whether the account exists", async () => {
  const admin = await user("admin");
  const member = await user("member");
  const org = await createSchoolOrg(admin.id, "Testskole");
  const known = await addMemberByEmail(admin.id, org, ` ${member.email.toUpperCase()} `);
  const unknown = await addMemberByEmail(admin.id, org, `nobody-${run}@example.test`);
  assert.deepEqual(known, unknown);

  // The limit counts both the same way: owner + 11 invites = 12.
  for (let i = 0; i < 9; i++) assert.equal((await addMemberByEmail(admin.id, org, `fill${i}-${run}@example.test`)).ok, true);
  const full = await addMemberByEmail(admin.id, org, `one-more-${run}@example.test`);
  assert.equal(full.ok === false && full.error, "member-limit");

  assert.ok((await listOrgsFor(member.id)).some((o) => o.id === org));
  assert.equal((await listShared(member.id, org)).ok, true);
  const again = await addMemberByEmail(admin.id, org, `one-more-${run}@example.test`);
  assert.equal(again.ok, false, "accepting an invite does not change the count");
});

test("P2 access: only the confirmed owner of an address can use its invite", async () => {
  const admin = await user("admin2");
  const pending = await user("pending", false);
  const outsider = await user("outsider");
  const org = await createSchoolOrg(admin.id, "Testskole 2");
  await addMemberByEmail(admin.id, org, pending.email);
  assert.equal((await listShared(pending.id, org)).ok, false);
  assert.equal((await listShared(outsider.id, org)).ok, false);
  assert.equal((await addMemberByEmail(outsider.id, org, outsider.email)).ok, false);
  await query('update "user" set "emailVerified" = true where id = $1', [pending.id]);
  assert.equal((await listShared(pending.id, org)).ok, true);
});
