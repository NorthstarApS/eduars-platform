import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getPool, query } from "../src/server/db.server.ts";
import {
  MAIL_LIMITS,
  getMailDeliveryStatus,
  processDueMail,
  readLocalSinkMail,
  sendMagicLinkMail,
  sendPasswordResetMail,
  sendSecurityNoticeMail,
  sendWelcomeMail,
} from "../src/server/mail.server.ts";
import { redactSecrets } from "../src/server/redact.ts";

const run = Date.now();
const address = (name: string) => `p2mail-${name}-${run}@example.test`;
const link = (token: string) => `https://eduars.test/da-dk/konto/nulstil/#token=${token}`;
const outbox = mkdtempSync(join(tmpdir(), "claude-platform-mail-"));
const saved = { ...process.env };

test.before(() => {
  process.env.EDUARS_MAIL_OUTBOX = outbox;
  process.env.EDUARS_BREVO_API_KEY = "xkeysib-p2-mock-key";
  process.env.EDUARS_MAIL_MAX_NEW_RECIPIENTS_PER_HOUR = "100000";
});
test.after(async () => {
  for (const key of ["EDUARS_MAIL_OUTBOX", "EDUARS_BREVO_API_KEY", "EDUARS_MAIL_MAX_NEW_RECIPIENTS_PER_HOUR"]) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
  rmSync(outbox, { recursive: true, force: true });
  await query("delete from mail_outbox where to_email like $1", [`p2mail-%-${run}@example.test`]);
  await getPool().end();
});

/** A provider double that counts calls and answers from a script. */
function provider(...answers: Array<() => Response>) {
  const bodies: string[] = [];
  const fetchImpl = (async (_url: unknown, init?: RequestInit) => {
    bodies.push(String(init?.body));
    return (answers[bodies.length - 1] ?? answers[answers.length - 1])();
  }) as unknown as typeof fetch;
  return { bodies, fetchImpl };
}
const accepted = () => Response.json({ messageId: "<ok@brevo.test>" }, { status: 201 });
const refused = () => {
  throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } });
};
const makeDue = (id: string) => query("update mail_outbox set next_attempt_at = now() - interval '1 second' where id = $1", [id]);
const rawRow = async (id: string) => (await query("select * from mail_outbox where id = $1", [id])).rows[0];

test("P2 mail: local transport keeps the link out of the database and in a private file", async () => {
  const res = await sendPasswordResetMail(address("local"), link("LOCALSECRET"));
  assert.equal(res.status, "local_sink");
  assert.equal(JSON.stringify(await rawRow(res.id)).includes("LOCALSECRET"), false);
  assert.ok(readLocalSinkMail(res.id)?.includes(link("LOCALSECRET")));
  assert.equal(statSync(join(outbox, `${res.id}.txt`)).mode & 0o077, 0);
  assert.ok(readFileSync(join(outbox, `${res.id}.txt`), "utf8").startsWith("To: "));
});

test("P2 mail: a refused connection is retried, sent once and the encrypted payload is removed", async () => {
  const api = provider(refused, accepted);
  const first = await sendPasswordResetMail(address("retry"), link("RETRYSECRET"), { transport: "brevo", fetchImpl: api.fetchImpl });
  assert.equal(first.status, "retry");
  const waiting = await rawRow(first.id);
  assert.ok(waiting.payload_encrypted);
  assert.equal(JSON.stringify(waiting).includes("RETRYSECRET"), false);
  assert.ok(waiting.next_attempt_at > new Date());

  await processDueMail({ fetchImpl: api.fetchImpl });
  assert.equal(api.bodies.length, 1, "not before the delay has passed");

  await makeDue(first.id);
  await Promise.all([processDueMail({ fetchImpl: api.fetchImpl }), processDueMail({ fetchImpl: api.fetchImpl })]);
  assert.equal(api.bodies.length, 2, "two workers must not both send it");
  assert.ok(api.bodies[1].includes("RETRYSECRET"), "the retry carries the real link");
  const done = await rawRow(first.id);
  assert.equal(done.status, "sent");
  assert.equal(done.attempts, 2);
  assert.equal(done.payload_encrypted, null);
});

test("P2 mail: rate limiting by the provider respects its reset time", async () => {
  const api = provider(() => new Response("slow down", { status: 429, headers: { "x-sib-ratelimit-reset": "300" } }));
  const res = await sendWelcomeMail(address("429"), "Test", { transport: "brevo", fetchImpl: api.fetchImpl });
  assert.equal(res.status, "retry");
  const wait = ((await rawRow(res.id)).next_attempt_at.getTime() - Date.now()) / 1000;
  assert.ok(wait > 280 && wait < 310, `waited ${wait}`);
});

test("P2 mail: gives up after four attempts", async () => {
  const api = provider(refused);
  const res = await sendWelcomeMail(address("giveup"), "Test", { transport: "brevo", fetchImpl: api.fetchImpl });
  for (let i = 0; i < 6; i++) {
    await makeDue(res.id);
    await processDueMail({ fetchImpl: api.fetchImpl });
  }
  assert.equal(api.bodies.length, 4);
  assert.equal((await getMailDeliveryStatus(res.id))?.status, "failed");
  assert.equal((await rawRow(res.id)).payload_encrypted, null);
});

test("P2 mail: an uncertain outcome is never resent", async () => {
  for (const [name, answer] of [
    ["timeout", () => { throw new DOMException("timed out", "TimeoutError"); }],
    ["http500", () => new Response("oops", { status: 500 })],
  ] as Array<[string, () => Response]>) {
    const api = provider(answer);
    const res = await sendWelcomeMail(address(name), "Test", { transport: "brevo", fetchImpl: api.fetchImpl });
    assert.equal(res.status, "unknown", name);
    await processDueMail({ fetchImpl: api.fetchImpl });
    assert.equal(api.bodies.length, 1, name);
  }
});

test("P2 mail: a crash while sending is settled as unknown, not resent", async () => {
  const api = provider(refused);
  const res = await sendWelcomeMail(address("crash"), "Test", { transport: "brevo", fetchImpl: api.fetchImpl });
  await query("update mail_outbox set status = 'sending', updated_at = now() - interval '10 minutes' where id = $1", [res.id]);
  await processDueMail({ fetchImpl: api.fetchImpl });
  assert.equal(api.bodies.length, 1);
  assert.equal((await getMailDeliveryStatus(res.id))?.status, "unknown");
});

test("P2 mail: a mail whose link has died is not sent", async () => {
  const api = provider(refused, accepted);
  const res = await sendMagicLinkMail(address("expired"), link("DEAD"), { transport: "brevo", fetchImpl: api.fetchImpl });
  await query("update mail_outbox set expires_at = now() - interval '1 second' where id = $1", [res.id]);
  await makeDue(res.id);
  await processDueMail({ fetchImpl: api.fetchImpl });
  assert.equal(api.bodies.length, 1);
  assert.equal((await getMailDeliveryStatus(res.id))?.status, "expired");
});

test("P2 mail: simultaneous sends with the same key give one mail", async () => {
  const api = provider(accepted);
  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      sendWelcomeMail(address("dedupe"), "Test", { transport: "brevo", fetchImpl: api.fetchImpl, dedupeKey: "user-1" }),
    ),
  );
  assert.equal(api.bodies.length, 1);
  assert.equal(new Set(results.map((r) => r.id)).size, 1);
  assert.equal(results.filter((r) => r.duplicate).length, 4);
});

test("P2 mail: the limit is per recipient, ignores letter case and never silences security notices", async () => {
  const to = address("flood");
  const results = await Promise.all(
    Array.from({ length: MAIL_LIMITS.perTemplate + 3 }, (_, i) => sendPasswordResetMail(i % 2 ? to.toUpperCase() : to, link(`F${i}`))),
  );
  assert.equal(results.filter((r) => r.status === "local_sink").length, MAIL_LIMITS.perTemplate);
  assert.equal(results.filter((r) => r.status === "suppressed").length, 3);
  assert.equal((await sendPasswordResetMail(address("other"), link("O"))).status, "local_sink", "others are not affected");
  assert.equal((await sendSecurityNoticeMail(to, "Test")).status, "local_sink");
});

test("P2 mail: the cap on strangers does not block confirmed accounts", async () => {
  const known = address("known");
  await query('insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1,$1,$2,true,now(),now())', [
    `p2mail_known_${run}`,
    known,
  ]);
  process.env.EDUARS_MAIL_MAX_NEW_RECIPIENTS_PER_HOUR = "1";
  try {
    await sendMagicLinkMail(address("stranger1"), link("S1"));
    const stranger = await sendMagicLinkMail(address("stranger2"), link("S2"));
    assert.equal(stranger.status, "suppressed");
    assert.equal(stranger.error, "new-recipient-limit");
    assert.equal((await sendMagicLinkMail(known, link("K"))).status, "local_sink");
  } finally {
    process.env.EDUARS_MAIL_MAX_NEW_RECIPIENTS_PER_HOUR = "100000";
    await query('delete from "user" where id = $1', [`p2mail_known_${run}`]);
  }
});

test("P2 mail: provider errors and logs are redacted", async () => {
  const logged: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => void logged.push(args.join(" "));
  try {
    const api = provider(() => new Response(`bad ${address("error")} ${link("ERRSECRET")} token=ERRTOKEN key xkeysib-p2-mock-key ${"x".repeat(900)}`, { status: 400 }));
    const res = await sendPasswordResetMail(address("error"), link("ERRSECRET"), { transport: "brevo", fetchImpl: api.fetchImpl });
    assert.equal(res.status, "failed");
    const everything = JSON.stringify(await rawRow(res.id)) + logged.join("\n") + JSON.stringify(res);
    for (const secret of ["ERRSECRET", "ERRTOKEN", "xkeysib-p2-mock-key"]) assert.equal(everything.includes(secret), false, secret);
    assert.equal(logged.length, 1);
    assert.equal(logged[0].includes("@example.test"), false, "no addresses in logs");
    assert.ok((res.error?.length ?? 0) <= 300);
  } finally {
    console.error = original;
  }
  assert.equal(redactSecrets('{"token":"abc123","n":1}').includes("abc123"), false);
});

test("P2 mail: the local transport never writes a link on a real production site", async () => {
  const before = { NODE_ENV: process.env.NODE_ENV, EDUARS_ENV: process.env.EDUARS_ENV, BETTER_AUTH_URL: process.env.BETTER_AUTH_URL };
  const set = (values: Record<string, string | undefined>) => {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
  try {
    for (const [name, env, allowed] of [
      ["public", { NODE_ENV: "production", BETTER_AUTH_URL: "https://eduars.com" }, false],
      ["explicit", { EDUARS_ENV: "production", BETTER_AUTH_URL: "http://127.0.0.1:4688" }, false],
      ["testbuild", { NODE_ENV: "production", BETTER_AUTH_URL: "http://127.0.0.1:4688" }, true],
    ] as Array<[string, Record<string, string>, boolean]>) {
      set(before);
      set(env);
      const res = await sendPasswordResetMail(address(`prod-${name}`), link("PRODSECRET"));
      assert.equal(res.status, allowed ? "local_sink" : "failed", name);
      assert.equal(readLocalSinkMail(res.id) !== null, allowed, name);
    }
  } finally {
    set(before);
  }
});
