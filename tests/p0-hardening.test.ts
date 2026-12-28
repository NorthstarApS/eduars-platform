import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { computeOutputBuildHash } from "../scripts/build-hash.mjs";
import {
  __resetRateLimitForTests,
  checkRateLimit,
  clientIpFromRequest,
} from "../src/server/rate-limit.server.ts";
import {
  __resetRoomsForTests,
  createRoom,
  getRoom,
  issueTeacherToken,
  setPayload,
  verifyTeacherToken,
} from "../src/lib/classroom/rooms.ts";
import { hydrateRoomFromPostgres, persistRoomToPostgres } from "../src/server/live.server.ts";
import { redactSensitiveMailBody, sendVerificationMail } from "../src/server/mail.server.ts";
import { getPool, query } from "../src/server/db.server.ts";
import { ensurePersonalWorkspace } from "../src/server/authz.server.ts";
import { saveWorkspace } from "../src/server/workspace.server.ts";
import { emptyState } from "../src/lib/classroom/storage.ts";

test("P0 hardening: build-hash covers full .output so server-only changes alter buildHashSha256", () => {
  const dir = mkdtempSync(join(tmpdir(), "eduars-build-hash-"));
  try {
    mkdirSync(join(dir, "public", "assets"), { recursive: true });
    mkdirSync(join(dir, "server"), { recursive: true });
    writeFileSync(join(dir, "public", "assets", "index-AAA.js"), "console.log('client');");
    writeFileSync(join(dir, "server", "index.mjs"), "export const v = 1;");

    const before = computeOutputBuildHash(dir);
    assert.equal(before.fileCount, 2);
    assert.equal(before.clientEntry, "/assets/index-AAA.js");
    assert.equal(before.serverEntry, "server/index.mjs");

    // Change only server bundle; client bundle stays identical
    writeFileSync(join(dir, "server", "index.mjs"), "export const v = 2;");
    const after = computeOutputBuildHash(dir);
    assert.equal(after.clientEntrySha256, before.clientEntrySha256);
    assert.notEqual(after.serverEntrySha256, before.serverEntrySha256);
    assert.notEqual(after.buildHashSha256, before.buildHashSha256);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("P0 hardening: clientIpFromRequest ignores spoofable X-Forwarded-For unless EDUARS_TRUST_PROXY is enabled", () => {
  const prev = process.env.EDUARS_TRUST_PROXY;
  try {
    delete process.env.EDUARS_TRUST_PROXY;
    const spoofed = new Request("http://127.0.0.1/api/live/join", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8", "x-real-ip": "9.9.9.9" },
    });
    assert.equal(clientIpFromRequest(spoofed), "direct");

    // With trusted proxy, prefer x-real-ip or rightmost proxy-appended x-forwarded-for (not leftmost spoof)
    const xffOnly = new Request("http://127.0.0.1/api/live/join", {
      headers: { "x-forwarded-for": "1.1.1.1, 198.51.100.42" },
    });
    assert.equal(clientIpFromRequest(xffOnly, { trustProxy: true }), "198.51.100.42");

    // With cloudflare mode, prefer cf-connecting-ip
    const cfReq = new Request("http://127.0.0.1/api/live/join", {
      headers: { "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.1.1.1" },
    });
    assert.equal(clientIpFromRequest(cfReq, { trustProxy: "cloudflare" }), "203.0.113.7");
  } finally {
    if (prev === undefined) delete process.env.EDUARS_TRUST_PROXY;
    else process.env.EDUARS_TRUST_PROXY = prev;
  }
});

test("P0 hardening: classroom-scale rate limit allows 40 students joining from one school IP", () => {
  __resetRateLimitForTests();
  const base = 1_700_000_000_000;
  for (let i = 0; i < 40; i++) {
    const r = checkRateLimit("live.join", "school-nat-ip", { max: 180, windowMs: 60_000 }, base + i * 50);
    assert.equal(r.allowed, true);
  }
});

test("P0 hardening (PostgreSQL): multi-tab teacher resume keeps Tab A token valid alongside Tab B token", async () => {
  __resetRoomsForTests();
  const room = createRoom("quiz", { title: "Multi-tab" }, "teacher_multitab");
  const tokenA = room.teacherToken;
  const tokenB = issueTeacherToken(room);
  assert.notEqual(tokenA, tokenB);
  assert.equal(verifyTeacherToken(room, tokenA), true);
  assert.equal(verifyTeacherToken(room, tokenB), true);
  assert.equal(verifyTeacherToken(room, "wrong"), false);

  await persistRoomToPostgres(room.code);
  __resetRoomsForTests();
  const hydrated = await hydrateRoomFromPostgres(room.code);
  assert.ok(hydrated);
  assert.equal(verifyTeacherToken(hydrated, tokenA), true, "Tab A token must remain valid after Postgres hydrate");
  assert.equal(verifyTeacherToken(hydrated, tokenB), true, "Tab B token must be valid after Postgres hydrate");
  assert.equal(setPayload(room.code, { title: "From Tab A" }, tokenA).ok, true);
  assert.equal(setPayload(room.code, { title: "From Tab B" }, tokenB).ok, true);
  assert.equal("_teacherTokenHashes" in hydrated.payload, false, "internal hashes must not leak into room payload");

  await query("delete from live_sessions where code = $1", [room.code]);
});

test("P0 hardening (PostgreSQL): workspace writes enforce strict server-side revision equality", async () => {
  const uid = `p0h_ws_${Date.now()}`;
  await query("insert into \"user\" (id, name, email, \"emailVerified\") values ($1,$2,$3,true)", [
    uid,
    "Hardening Teacher",
    `${uid}@example.test`,
  ]);
  const wsId = await ensurePersonalWorkspace(uid);
  try {
    const first = await saveWorkspace(uid, wsId, 0, emptyState("da"));
    assert.equal(first.ok, true);
    if (!first.ok) throw new Error("expected ok");

    // Stale revision (< serverRev) rejected with 409 conflict
    const stale = await saveWorkspace(uid, wsId, 0, emptyState("da"));
    assert.equal(stale.ok, false);

    // Future forged revision (> serverRev) also rejected
    const forged = await saveWorkspace(uid, wsId, first.revision + 5, emptyState("da"));
    assert.equal(forged.ok, false);

    // Exact revision succeeds
    const exact = await saveWorkspace(uid, wsId, first.revision, emptyState("da"));
    assert.equal(exact.ok, true);
  } finally {
    await query("delete from \"user\" where id = $1", [uid]);
  }
});

test("P0 hardening (PostgreSQL): sensitive auth links are redacted in mail_outbox in brevo mode", async () => {
  const secretUrl = "https://eduars.com/api/auth/verify-email?token=SUPER_SECRET_TOKEN_12345";
  assert.equal(
    redactSensitiveMailBody(`Klik her: ${secretUrl}`, "email_verification").includes("SUPER_SECRET_TOKEN_12345"),
    false,
  );

  const prevKey = process.env.EDUARS_BREVO_API_KEY;
  process.env.EDUARS_BREVO_API_KEY = "xkeysib-test-redaction-key";
  let capturedBody = "";
  const mockFetch = (async (_url: unknown, init?: RequestInit) => {
    capturedBody = String(init?.body ?? "");
    return new Response(JSON.stringify({ messageId: "<msg-redact@brevo.test>" }), { status: 201 });
  }) as unknown as typeof fetch;

  try {
    const res = await sendVerificationMail("redact-test@example.test", secretUrl, {
      transport: "brevo",
      fetchImpl: mockFetch,
    });
    assert.equal(res.status, "sent");
    assert.equal(capturedBody.includes("SUPER_SECRET_TOKEN_12345"), true, "Brevo payload must still carry real verification link");

    const row = await query<{ body: string }>("select body from mail_outbox where id = $1", [res.id]);
    assert.equal(row.rowCount, 1);
    assert.equal(row.rows[0].body.includes("SUPER_SECRET_TOKEN_12345"), false, "mail_outbox must not keep verification token in plaintext in brevo mode");
    assert.equal(row.rows[0].body.includes("[REDACTED_AUTH_LINK]"), true);

    await query("delete from mail_outbox where id = $1", [res.id]);
  } finally {
    if (prevKey === undefined) delete process.env.EDUARS_BREVO_API_KEY;
    else process.env.EDUARS_BREVO_API_KEY = prevKey;
  }
});

test.after(async () => {
  await getPool().end();
});
