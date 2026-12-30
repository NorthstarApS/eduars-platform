import assert from "node:assert/strict";
import test from "node:test";
import { accountTexts } from "../src/lib/account-texts.ts";
import {
  claimCodeFromHash,
  claimErrorText,
  claimOutcome,
  cleanClaimCode,
  holdClaimCode,
  pathAfterLogin,
  stashClaimForRedirect,
  takeHeldClaimCode,
} from "../src/lib/skoleabc-claim.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { entitlementsFor } from "../src/server/entitlements.server.ts";
import { __resetRateLimitForTests } from "../src/server/rate-limit.server.ts";
import { claimResponse, handleSkoleAbcEvent } from "../src/server/skoleabc.server.ts";
import { loadWorkspace, saveWorkspace } from "../src/server/workspace.server.ts";

process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET ||= "synthetic-test-secret";
const run = Date.now();
let n = 0;

async function user(name: string) {
  const id = `p2claim_${name}_${run}`;
  await query('insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$1,$2,true,now(),now())', [id, `${id}@example.test`]);
  return id;
}
async function buy(orderId: string) {
  const res = await handleSkoleAbcEvent({
    id: `p2claim_evt_${run}_${++n}`, type: "purchase.completed", productCode: `p2claim-${run}`, orderId, occurredAt: new Date().toISOString(),
  });
  return ("claimToken" in res && res.claimToken) || "";
}
const refund = (orderId: string) =>
  handleSkoleAbcEvent({ id: `p2claim_evt_${run}_${++n}`, type: "purchase.refunded", productCode: `p2claim-${run}`, orderId, occurredAt: new Date().toISOString() });
async function claim(userId: string, body: unknown) {
  const res = await claimResponse(userId, new Request("http://local.test/", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
  return { status: res.status, headers: Object.fromEntries(res.headers), text: await res.text() };
}
const outcome = (res: { status: number; text: string }) => claimOutcome(res.status, JSON.parse(res.text));
const lessons = async (userId: string) => (await loadWorkspace(userId, await ensurePersonalWorkspace(userId, "x"))).state.lessons.map((l) => l.title);

test.after(async () => {
  await query('delete from "user" where id like $1', [`p2claim_%_${run}`]);
  await getPool().end();
});

test("P2 claim: first time, again, and with spaces from pasting", async () => {
  const a = await user("a");
  const token = await buy("1");
  const first = outcome(await claim(a, { claimToken: ` ${token.slice(0, 10)}\n${token.slice(10)}\u200b ` }));
  assert.equal(first.kind, "claimed");
  assert.ok("items" in first && first.packTitle.includes("SkoleABC") && first.items.length >= 2);
  assert.equal(outcome(await claim(a, { claimToken: token })).kind, "already");
  const titles = await lessons(a);
  assert.equal(new Set(titles).size, titles.length);
});

test("P2 claim: unusable codes get exactly the same answer", async () => {
  const [a, b] = [await user("b1"), await user("b2")];
  const used = await buy("10");
  await claim(a, { claimToken: used });
  const refunded = await buy("11");
  await refund("11");
  const ownRefunded = await buy("12");
  await claim(b, { claimToken: ownRefunded });
  await refund("12");
  const answers = [];
  for (const body of [{ claimToken: used }, { claimToken: refunded }, { claimToken: ownRefunded }, { claimToken: "claim_never-existed" }, { claimToken: "" }, { claimToken: 5 }, {}, "not json", "null"]) {
    answers.push(await claim(b, body));
  }
  assert.equal(answers[0].status, 400);
  assert.deepEqual(JSON.parse(answers[0].text), { ok: false, error: "invalid-claim" });
  for (const answer of answers) assert.deepEqual(answer, answers[0]);
});

test("P2 claim: a failed import keeps the access and can be repeated", async () => {
  const [a, other] = [await user("c1"), await user("c2")];
  const [ws, otherWs] = [await ensurePersonalWorkspace(a, "x"), await ensurePersonalWorkspace(other, "x")];
  const token = await buy("20");
  // Another workspace holds the lesson's id, so saving the material is refused.
  await query("insert into lessons (id, workspace_id, title) values ($1,$2,'x')", [`${ws}-pack-skoleabc-læs`, otherWs]);
  const failed = await claim(a, { claimToken: token });
  assert.equal(outcome(failed).kind, "import-failed");
  assert.equal(failed.text.includes(token), false);
  assert.equal((await entitlementsFor(a)).capabilities["product.skoleabc"], true);
  assert.equal((await lessons(a)).length, 0);
  assert.equal(outcome(await claim(other, { claimToken: token })).kind, "invalid", "the code still belongs to the first teacher");

  await query("delete from lessons where workspace_id = $1", [otherWs]);
  assert.equal(outcome(await claim(a, { claimToken: token })).kind, "already");
  assert.equal((await lessons(a)).length, 1);
  const access = await query("select 1 from entitlements where subject_id = $1 and source = 'skoleabc_access'", [a]);
  assert.equal(access.rowCount, 1);
});

test("P2 claim: a classroom that was open before cannot overwrite the material", async () => {
  const a = await user("d");
  const ws = await ensurePersonalWorkspace(a, "x");
  const start = await loadWorkspace(a, ws);
  const first = await saveWorkspace(a, ws, start.revision, start.state);
  assert.ok(first.ok);
  const open = await loadWorkspace(a, ws);
  await claim(a, { claimToken: await buy("30") });
  const late = await saveWorkspace(a, ws, open.revision, { ...open.state, lessons: [{ id: `own-${run}`, title: "Egen", steps: [] }] });
  assert.equal(late.ok, false, "the open tab gets a conflict instead");
  assert.equal((await lessons(a)).length, 1);
});

test("P2 claim: the limit counts per teacher", async () => {
  __resetRateLimitForTests();
  const [a, b] = [await user("e1"), await user("e2")];
  for (let i = 0; i < 20; i++) assert.equal((await claim(a, { claimToken: "x" })).status, 400);
  assert.equal(outcome(await claim(a, { claimToken: "x" })).kind, "limited");
  assert.equal((await claim(b, { claimToken: "x" })).status, 400);
});

test("P2 claim: unexpected answers never look like success", () => {
  for (const [status, body, kind] of [
    [401, { ok: false }, "signed-out"], [500, { ok: false, error: "claim-failed" }, "failed"], [502, null, "failed"],
    [200, "<html>", "failed"], [200, { ok: false }, "failed"], [400, {}, "failed"],
  ] as const) assert.equal(claimOutcome(status, body).kind, kind);
});

test("P2 claim: the code is read only from the part after #, and kept only briefly", () => {
  assert.equal(claimCodeFromHash("#kode=claim_a-b_C%20"), "claim_a-b_C");
  assert.equal(claimCodeFromHash("#token=x"), "");
  assert.equal(claimCodeFromHash(""), "");
  assert.equal(cleanClaimCode("\ufeff claim_\u00a0a\tb \r\n"), "claim_ab");
  holdClaimCode("claim_x", 1000);
  assert.equal(takeHeldClaimCode(2000), "claim_x");
  assert.equal(takeHeldClaimCode(2000), "", "given once");
  holdClaimCode("claim_x", 1000);
  assert.equal(takeHeldClaimCode(1000 + 31 * 60_000), "");
});


test("P2 claim: OIDC redirect keeps the SkoleABC code in the same tab only", () => {
  const store = new Map<string, string>();
  const original = globalThis.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
    },
  });
  try {
    holdClaimCode("claim_oidc", 1000);
    assert.equal(store.size, 0, "ordinary login stays in memory");
    stashClaimForRedirect(1500);
    holdClaimCode("", 1600);
    assert.equal(takeHeldClaimCode(2000), "claim_oidc");
    assert.equal(takeHeldClaimCode(2000), "", "given once");
    assert.equal(store.size, 0);
  } finally {
    if (original === undefined) delete (globalThis as { sessionStorage?: Storage }).sessionStorage;
    else Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: original });
  }
});
test("P2 claim: after login only the claim page is an accepted destination", () => {
  assert.equal(pathAfterLogin("de-de", "indloes"), "/de-de/konto/indloes/");
  for (const name of [null, "", "https://evil.test", "//evil.test", "/klasse/", "../indloes", "javascript:alert(1)"]) assert.equal(pathAfterLogin("da-dk", name), null);
});

test("P2 claim: every language has its own texts", () => {
  const da = accountTexts("da");
  const keys = (Object.keys(da) as Array<keyof typeof da>).filter((key) => key.startsWith("claim"));
  assert.ok(keys.length > 15);
  for (const lang of ["en", "de", "sv", "nb"] as const) {
    const t = accountTexts(lang);
    for (const key of keys) assert.ok(t[key], `${lang}.${key}`);
    assert.notEqual(t.claimBody, da.claimBody);
    for (const key of ["claimDone", "claimAlready"] as const) assert.ok(t[key].includes("{pack}"));
    assert.ok(t.claimAccount.includes("{email}"));
    const errors = (["invalid", "limited", "signed-out", "import-failed", "failed"] as const).map((kind) => claimErrorText(kind, t));
    assert.equal(new Set(errors).size, 5);
  }
});
