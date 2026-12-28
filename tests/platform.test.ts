import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { entitlementsFor } from "../src/server/entitlements.server.ts";
import { signPayload, verifySignature } from "../src/server/skoleabc.server.ts";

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
});
