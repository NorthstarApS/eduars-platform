import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { entitlementsFor } from "../src/server/entitlements.server.ts";
import { readSkoleAbcWebhookBody, signPayload, verifySignature } from "../src/server/skoleabc.server.ts";

test("guest entitlements keep classroom tools free", async () => {
  const snap = await entitlementsFor(null);
  assert.equal(snap.capabilities["classroom.tools"], true);
  assert.equal(snap.expiredKeepsData, true);
  assert.ok(snap.sources.includes("free"));
});

test("skoleabc webhook signature rejects stale timestamps", () => {
  process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET = process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET || "test-secret";
  const raw = JSON.stringify({ id: "evt_1", type: "purchase.completed" });
  const stale = String(Date.now() - 10 * 60 * 1000);
  const sig = createHmac("sha256", process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET).update(`${stale}.${raw}`).digest("hex");
  assert.equal(verifySignature(raw, stale, sig), false);
});

test("skoleabc webhook signature accepts a fresh payload", () => {
  process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET = process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET || "test-secret";
  const raw = JSON.stringify({ id: "evt_2", type: "purchase.completed" });
  const ts = String(Date.now());
  const sig = signPayload(raw, ts);
  assert.equal(verifySignature(raw, ts, sig), true);
  assert.equal(verifySignature(raw, ts, sig.toUpperCase()), true);
});

test("skoleabc webhook signature rejects truncated, non-hex and wrong-length values", () => {
  process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET = process.env.EDUARS_SKOLEABC_WEBHOOK_SECRET || "test-secret";
  const raw = JSON.stringify({ id: "evt_3", type: "purchase.completed" });
  const ts = String(Date.now());
  const sig = signPayload(raw, ts);
  assert.equal(verifySignature(raw, ts, sig.slice(0, 63)), false);
  assert.equal(verifySignature(raw, ts, `${sig}00`), false);
  assert.equal(verifySignature(raw, ts, `sha256=${sig}`), false);
  assert.equal(verifySignature(raw, ts, "zz".repeat(32)), false);
  assert.equal(verifySignature(raw, ts, "é".repeat(32)), false);
  assert.equal(verifySignature(raw, ts, ""), false);
});

test("skoleabc webhook body rejects invalid JSON and missing fields without throwing", () => {
  assert.deepEqual(readSkoleAbcWebhookBody("{not json"), { ok: false, error: "invalid-json" });
  assert.deepEqual(readSkoleAbcWebhookBody("null"), { ok: false, error: "invalid-event" });
  assert.deepEqual(readSkoleAbcWebhookBody("[]"), { ok: false, error: "invalid-event" });
  assert.deepEqual(readSkoleAbcWebhookBody("{}"), { ok: false, error: "invalid-event" });
  assert.deepEqual(readSkoleAbcWebhookBody(JSON.stringify({ id: "", type: "purchase.completed", productCode: "p", occurredAt: "2026-01-01T00:00:00.000Z" })), {
    ok: false,
    error: "invalid-event",
  });
  const ok = readSkoleAbcWebhookBody(
    JSON.stringify({ id: "evt_4", type: "purchase.completed", productCode: "p", orderId: 1001, occurredAt: "2026-01-01T00:00:00.000Z" }),
  );
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.event.orderId, "1001");
});
