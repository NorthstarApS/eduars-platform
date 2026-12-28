import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  getMailDeliveryStatus,
  listRecentMailDeliveries,
  sendMagicLinkMail,
  sendPasswordResetMail,
  sendSecurityNoticeMail,
  sendVerificationMail,
  sendWelcomeMail,
} from "../src/server/mail.server.ts";
import { getPool } from "../src/server/db.server.ts";

// Unique per run: the per-recipient mail limit would otherwise count earlier runs.
const run = Date.now();

test("P0.3: local sink persists verification, reset, magic link, welcome and security mails with status", async () => {
  const outDir = join(tmpdir(), `eduars-p03-outbox-${Date.now()}`);
  const prevDir = process.env.EDUARS_MAIL_OUTBOX;
  const prevTransport = process.env.EDUARS_MAIL_TRANSPORT;
  process.env.EDUARS_MAIL_OUTBOX = outDir;
  process.env.EDUARS_MAIL_TRANSPORT = "local";

  try {
    const r1 = await sendVerificationMail(`laerer-${run}@example.test`, "https://eduars.test/verify?t=1");
    assert.equal(r1.status, "local_sink");
    assert.equal(r1.provider, "local");
    assert.ok(existsSync(join(outDir, `${r1.id}.txt`)));
    const fileText = readFileSync(join(outDir, `${r1.id}.txt`), "utf8");
    assert.ok(fileText.includes("https://eduars.test/verify?t=1"));

    const st1 = await getMailDeliveryStatus(r1.id);
    assert.ok(st1);
    assert.equal(st1.template, "email_verification");
    assert.equal(st1.status, "local_sink");
    assert.equal(st1.attempts, 1);

    const r2 = await sendPasswordResetMail(`laerer-${run}@example.test`, "https://eduars.test/reset?t=2");
    const r3 = await sendMagicLinkMail(`laerer-${run}@example.test`, "https://eduars.test/magic?t=3");
    const r4 = await sendWelcomeMail(`laerer-${run}@example.test`, "Mette");
    const r5 = await sendSecurityNoticeMail(`laerer-${run}@example.test`, "Ny adgangskode gemt");

    for (const r of [r2, r3, r4, r5]) {
      assert.equal(r.status, "local_sink");
    }

    const recent = await listRecentMailDeliveries(10);
    assert.ok(recent.length >= 5);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
    process.env.EDUARS_MAIL_OUTBOX = prevDir;
    process.env.EDUARS_MAIL_TRANSPORT = prevTransport;
  }
});

test("P0.3: mocked Brevo transport sends v3 payload and records provider_message_id", async () => {
  const prevKey = process.env.EDUARS_BREVO_API_KEY;
  const prevFrom = process.env.EDUARS_MAIL_FROM_EMAIL;
  process.env.EDUARS_BREVO_API_KEY = "xkeysib-mock-eduars-test-key";
  process.env.EDUARS_MAIL_FROM_EMAIL = "noreply@eduars.com";

  let capturedUrl = "";
  let capturedHeaders: Record<string, string> = {};
  let capturedBody: Record<string, unknown> = {};

  const mockFetch: typeof fetch = async (input, init) => {
    capturedUrl = String(input);
    capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
    capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    return new Response(JSON.stringify({ messageId: "<mock-msg-123@brevo.test>" }), {
      status: 201,
      headers: { "content-type": "application/json" },
    });
  };

  try {
    const res = await sendPasswordResetMail(`mock-${run}@example.test`, "https://eduars.test/reset?token=abc", {
      transport: "brevo",
      fetchImpl: mockFetch,
    });
    assert.equal(res.status, "sent");
    assert.equal(res.provider, "brevo");
    assert.equal(res.providerMessageId, "<mock-msg-123@brevo.test>");
    assert.equal(capturedUrl, "https://api.brevo.com/v3/smtp/email");
    assert.equal(capturedHeaders["api-key"], "xkeysib-mock-eduars-test-key");
    assert.deepEqual(capturedBody.sender, { email: "noreply@eduars.com", name: "Eduars" });
    assert.deepEqual(capturedBody.to, [{ email: `mock-${run}@example.test` }]);

    const row = await getMailDeliveryStatus(res.id);
    assert.ok(row);
    assert.equal(row.status, "sent");
    assert.equal(row.provider, "brevo");
    assert.equal(row.providerMessageId, "<mock-msg-123@brevo.test>");
    assert.ok(row.sentAt);
  } finally {
    process.env.EDUARS_BREVO_API_KEY = prevKey;
    process.env.EDUARS_MAIL_FROM_EMAIL = prevFrom;
  }
});

test("P0.3: Brevo errors and missing API key record failed status without leaking secrets", async () => {
  const prevKey = process.env.EDUARS_BREVO_API_KEY;
  try {
    delete process.env.EDUARS_BREVO_API_KEY;
    const missingRes = await sendVerificationMail(`fail-${run}@example.test`, "https://eduars.test/v", {
      transport: "brevo",
    });
    assert.equal(missingRes.status, "failed");
    assert.equal(missingRes.error, "missing-env:EDUARS_BREVO_API_KEY");

    const secretKey = "xkeysib-super-secret-do-not-leak";
    process.env.EDUARS_BREVO_API_KEY = secretKey;
    const failFetch: typeof fetch = async () =>
      new Response(`Unauthorized key ${secretKey}`, { status: 401 });

    const errRes = await sendVerificationMail(`fail-${run}@example.test`, "https://eduars.test/v", {
      transport: "brevo",
      fetchImpl: failFetch,
    });
    assert.equal(errRes.status, "failed");
    assert.ok(errRes.error?.includes("brevo-http-401"));
    assert.equal(errRes.error?.includes(secretKey), false, "API key must be redacted from stored error");

    const row = await getMailDeliveryStatus(errRes.id);
    assert.ok(row);
    assert.equal(row.status, "failed");
    assert.equal(row.lastError?.includes(secretKey), false);
  } finally {
    process.env.EDUARS_BREVO_API_KEY = prevKey;
    await getPool().end();
  }
});
