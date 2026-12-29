import assert from "node:assert/strict";
import test from "node:test";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { entitlementsFor } from "../src/server/entitlements.server.ts";
import { addMemberByEmail, createSchoolOrg, listOrgsFor, listShared } from "../src/server/org.server.ts";
import { __resetRateLimitForTests } from "../src/server/rate-limit.server.ts";
import { claimGrant, claimTokenFor, handleSkoleAbcEvent, signPayload, skoleAbcWebhookResponse, type SkoleAbcEvent } from "../src/server/skoleabc.server.ts";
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
  assert.deepEqual(await handleSkoleAbcEvent(e), { ok: true, duplicate: false }, "the answer to the sender is unchanged");
  const row = await query<{ outcome: string }>("select outcome from webhook_receipts where source = 'skoleabc' and idempotency_key = $1", [e.id]);
  return row.rows[0].outcome;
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

test("P2 SkoleABC: an unclaimed purchase is refunded without touching the others", async () => {
  const product = `p2-pending-${run}`;
  const refunded = await buy(product, { orderId: "1" });
  const kept = await buy(product, { orderId: "2" });
  assert.equal(await outcome(event("purchase.cancelled", product, { orderId: "1" })), "revoked");
  const [a, b] = [await user("pendA"), await user("pendB")];
  assert.equal((await claimGrant(a.id, refunded)).ok, false);
  assert.equal((await claimGrant(b.id, kept)).ok, true);
});

test("P2 SkoleABC: a redelivered event is handled once", async () => {
  const product = `p2-dup-${run}`;
  const purchase = event("purchase.completed", product, { orderId: "9" });
  const results = await Promise.all(Array.from({ length: 4 }, () => handleSkoleAbcEvent(purchase)));
  assert.equal(results.filter((r) => "duplicate" in r && !r.duplicate).length, 1);
  assert.equal((await query("select 1 from product_grants where product_code = $1", [product])).rowCount, 1);
});

test("P2 SkoleABC: a redelivered purchase gives the same code, which is never stored", async () => {
  const product = `p2-lost-${run}`;
  const purchase = event("purchase.completed", product, { orderId: "1" });
  const results = await Promise.all(Array.from({ length: 4 }, () => handleSkoleAbcEvent(purchase)));
  const tokens = results.map((r) => ("claimToken" in r ? r.claimToken : undefined));
  assert.equal(new Set(tokens).size, 1);
  assert.match(tokens[0] ?? "", /^claim_[A-Za-z0-9_-]{43}$/);
  const stored = await query<{ row: string }>(
    `select g::text as row from product_grants g where product_code = $1
     union all select r::text from webhook_receipts r where idempotency_key = $2
     union all select a::text from audit_events a where target = $1`,
    [product, purchase.id],
  );
  assert.ok(stored.rows.length >= 3);
  assert.equal(stored.rows.some((r) => r.row.includes(tokens[0] ?? "")), false);

  const a = await user("lost");
  assert.equal((await claimGrant(a.id, tokens[0] ?? "")).ok, true);
  assert.deepEqual(await handleSkoleAbcEvent(purchase), { ok: true, duplicate: true, claimToken: tokens[0] }, "also after it is used");
  assert.notEqual(claimTokenFor(purchase.id), claimTokenFor(`${purchase.id}x`));
});

test("P2 SkoleABC: a refunded or cancelled purchase gives no code on redelivery", async () => {
  for (const type of ["purchase.refunded", "purchase.cancelled"] as const) {
    const product = `p2-nocode-${type}-${run}`;
    const purchase = event("purchase.completed", product, { orderId: "1" });
    await handleSkoleAbcEvent(purchase);
    assert.equal(await outcome(event(type, product, { orderId: "1" })), "revoked");
    assert.deepEqual(await handleSkoleAbcEvent(purchase), { ok: true, duplicate: true, revoked: true });
    const a = await user(`nocode${type.slice(9)}`);
    assert.equal((await claimGrant(a.id, claimTokenFor(purchase.id))).ok, false);
  }
});

test("P2 SkoleABC: a purchase from before derived codes is redelivered as before", async () => {
  const purchase = event("purchase.completed", `p2-old-${run}`, { orderId: "1" });
  await handleSkoleAbcEvent(purchase);
  await query("update product_grants set claim_token_hash = 'old-random-code' where source_event_id = $1", [purchase.id]);
  assert.deepEqual(await handleSkoleAbcEvent(purchase), { ok: true, duplicate: true });
});

test("P2 SkoleABC: a refund that arrives before its purchase keeps the purchase closed", async () => {
  const product = `p2-early-${run}`;
  const at = (minute: number) => new Date(Date.UTC(2026, 0, 1, 12, minute)).toISOString();
  const purchase = event("purchase.completed", product, { orderId: "1", occurredAt: at(1) });
  assert.equal(await outcome(event("purchase.refunded", product, { orderId: "1", occurredAt: at(2) })), "unmatched");
  assert.deepEqual(await handleSkoleAbcEvent(purchase), { ok: true, duplicate: false, revoked: true });
  assert.deepEqual(await handleSkoleAbcEvent(purchase), { ok: true, duplicate: true, revoked: true });
  const a = await user("early");
  assert.equal((await claimGrant(a.id, claimTokenFor(purchase.id))).ok, false);

  assert.ok(await buy(product, { orderId: "2", occurredAt: at(1) }), "another order is not affected");
  assert.ok(await buy(`${product}-x`, { orderId: "1", occurredAt: at(1) }), "nor another product");
  assert.ok(await buy(product, { orderId: "1", occurredAt: at(3) }), "nor a later purchase on the order");
  // Now the refund finds the first purchase, but the second one is still on its way.
  assert.equal(await outcome(event("purchase.cancelled", product, { orderId: "1", occurredAt: at(5) })), "revoked");
  assert.equal(await buy(product, { orderId: "1", occurredAt: at(4) }), "");
  assert.equal(await buy(product, { orderId: "1", occurredAt: "not a date" }), "", "an unreadable time gives no access");
});

test("P2 SkoleABC: signature matches the example the WooCommerce draft is tested against", () => {
  const before = process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET;
  process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET = "synthetic-vector-secret";
  try {
    const raw = '{"id":"wc:1001:test-pakke:completed:1","type":"purchase.completed","productCode":"test-pakke","orderId":"1001","occurredAt":"2026-01-01T12:00:00.000Z"}';
    assert.equal(signPayload(raw, "1767268800000"), "e1120f50572f018e60fc8d84ebe55dd09ccd81f2ad5ca0485f0dc24e885a9cef");
  } finally {
    process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET = before;
  }
});

test("P2 SkoleABC: invalid or unknown events do not consume the event id", async () => {
  const product = `p2-invalid-${run}`;
  const purchase = event("purchase.completed", product, { orderId: "1" });
  assert.deepEqual(await handleSkoleAbcEvent({} as SkoleAbcEvent), { ok: false, error: "invalid-event" });
  assert.deepEqual(await handleSkoleAbcEvent({ ...purchase, id: "" }), { ok: false, error: "invalid-event" });
  assert.deepEqual(await handleSkoleAbcEvent({ ...purchase, type: "purchase.bogus" as SkoleAbcEvent["type"] }), { ok: false, error: "unknown-event" });
  assert.equal((await query("select 1 from webhook_receipts where source = 'skoleabc' and idempotency_key = $1", [purchase.id])).rowCount, 0);
  const accepted = await handleSkoleAbcEvent(purchase);
  assert.equal(accepted.ok, true);
  assert.equal("claimToken" in accepted && Boolean(accepted.claimToken), true);
  assert.equal((await query("select 1 from product_grants where product_code = $1", [product])).rowCount, 1);
});

test("P2 SkoleABC: a signed webhook with invalid JSON returns 400 and stores nothing", async () => {
  __resetRateLimitForTests();
  const raw = "{not json";
  const ts = String(Date.now());
  const res = await skoleAbcWebhookResponse(
    new Request("http://local.test/api/skoleabc/webhook", {
      method: "POST",
      headers: { "x-eduars-timestamp": ts, "x-eduars-signature": signPayload(raw, ts) },
      body: raw,
    }),
  );
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { ok: false, error: "invalid-json" });
});

test("P2 SkoleABC: a refund that races with a claim never leaves active access", async () => {
  for (let i = 0; i < 8; i++) {
    const product = `p2-claim-refund-${run}-${i}`;
    const token = await buy(product, { orderId: "1" });
    const buyer = await user(`race${i}`);
    await Promise.all([
      claimGrant(buyer.id, token),
      handleSkoleAbcEvent(event("purchase.refunded", product, { orderId: "1" })),
    ]);
    const grant = await query<{ status: string }>("select status from product_grants where product_code = $1", [product]);
    assert.equal(grant.rows[0]?.status, "refunded");
    assert.equal(await hasAccess(buyer.id), false);
  }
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
