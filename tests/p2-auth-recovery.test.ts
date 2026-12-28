import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const outbox = mkdtempSync(join(tmpdir(), "claude-platform-auth-"));
process.env.EDUARS_MAIL_OUTBOX = outbox;
process.env.EDUARS_MAIL_TRANSPORT = "local";
process.env.EDUARS_MAIL_MAX_NEW_RECIPIENTS_PER_HOUR = "100000";
delete process.env.EDUARS_TRUST_PROXY;

const { auth, handleAuthRequest, passwordResetLink } = await import("../src/server/auth.server.ts");
const { CLIENT_IP_HEADER, ipKey, withTrustedClientIp } = await import("../src/server/auth-guard.server.ts");
const { getPool, query } = await import("../src/server/db.server.ts");
const { readLocalSinkMail } = await import("../src/server/mail.server.ts");
const { __resetRateLimitForTests, checkRateLimit, clientIpFromRequest } = await import("../src/server/rate-limit.server.ts");

const run = Date.now();
const base = process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:4177";
const address = (name: string) => `p2auth-${name}-${run}@example.test`;

function call(path: string, init: { body?: unknown; form?: Record<string, string>; cookie?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { origin: base, ...init.headers };
  if (init.cookie) headers.cookie = init.cookie;
  let body: string | undefined;
  if (init.form) {
    headers["content-type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(init.form).toString();
  } else if (init.body) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  return handleAuthRequest(new Request(path.startsWith("http") ? path : `${base}/api/auth${path}`, { method: body ? "POST" : "GET", headers, body }));
}
const cookieOf = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

async function mails(email: string, template: string) {
  const rows = await query<{ id: string; status: string }>(
    "select id, status from mail_outbox where to_email = $1 and template = $2 order by created_at",
    [email, template],
  );
  return rows.rows.map((row) => ({ ...row, link: readLocalSinkMail(row.id)?.match(/https?:\/\/\S+/)?.[0] ?? "" }));
}
async function register(name: string, password = "gammel-kode-1") {
  const email = address(name);
  assert.equal((await call("/sign-up/email", { body: { email, password, name } })).status, 200);
  const [mail] = await mails(email, "email_verification");
  assert.equal((await call("/sign-in/email", { body: { email, password } })).status, 403, "unconfirmed accounts cannot sign in");
  await call(mail.link);
  return email;
}
async function signIn(email: string, password: string) {
  const res = await call("/sign-in/email", { body: { email, password } });
  return { status: res.status, cookie: cookieOf(res) };
}
const hasSession = async (cookie: string) => Boolean(await (await call("/get-session", { cookie })).json());

test.beforeEach(() => __resetRateLimitForTests());
test.after(async () => {
  rmSync(outbox, { recursive: true, force: true });
  await query("delete from mail_outbox where to_email like $1", [`p2auth-%-${run}@example.test`]);
  await query('delete from "user" where email like $1', [`p2auth-%-${run}@example.test`]);
  await getPool().end();
});

test("P2 auth: confirm, sign in on two devices, reset, and every old session is closed", async () => {
  const email = await register("reset");
  await call((await mails(email, "email_verification"))[0].link);
  assert.equal((await mails(email, "welcome")).length, 1, "using the link twice gives one welcome mail");

  const phone = await signIn(email, "gammel-kode-1");
  const laptop = await signIn(email, "gammel-kode-1");
  assert.ok((await hasSession(phone.cookie)) && (await hasSession(laptop.cookie)));

  for (let i = 0; i < 2; i++) {
    const res = await call("/request-password-reset", { body: { email, redirectTo: "/en-gb/konto/" } });
    assert.equal(res.status, 200);
  }
  const [first, second] = await mails(email, "password_reset");
  assert.ok(second.link.startsWith(`${base}/en-gb/konto/nulstil/#token=`), "token travels in the fragment only");
  const token = (link: string) => decodeURIComponent(link.split("#token=")[1]);

  const stored = JSON.stringify((await query("select * from verification")).rows) + JSON.stringify((await query("select * from mail_outbox where to_email = $1", [email])).rows);
  assert.equal(stored.includes(token(second.link)), false, "reset token is not stored in plain text");

  const reset = (t: string, newPassword = "helt-ny-kode-2") => call("/reset-password", { body: { token: t, newPassword } });
  assert.equal((await reset(token(second.link))).status, 200);
  assert.equal(await hasSession(phone.cookie), false);
  assert.equal(await hasSession(laptop.cookie), false);
  assert.equal((await reset(token(second.link))).status, 400, "single use");
  assert.equal((await reset(token(first.link))).status, 400, "older reset links die too");
  assert.equal((await signIn(email, "gammel-kode-1")).status, 401);
  assert.equal((await signIn(email, "helt-ny-kode-2")).status, 200);
  assert.equal((await mails(email, "security_notice")).length, 1);
});

test("P2 auth: changing the password closes other devices even if the client does not ask for it", async () => {
  const email = await register("change");
  const here = await signIn(email, "gammel-kode-1");
  const other = await signIn(email, "gammel-kode-1");
  const res = await call("/change-password", {
    cookie: here.cookie,
    body: { currentPassword: "gammel-kode-1", newPassword: "helt-ny-kode-2", revokeOtherSessions: false },
  });
  assert.equal(res.status, 200);
  assert.equal(await hasSession(other.cookie), false);
  assert.equal(await hasSession(cookieOf(res)), true);
  assert.equal((await mails(email, "security_notice")).length, 1);
});

test("P2 auth: magic link is hashed in the database and works once", async () => {
  const email = await register("magic");
  assert.equal((await call("/sign-in/magic-link", { body: { email, callbackURL: "/da-dk/konto/" } })).status, 200);
  const [mail] = await mails(email, "magic_link");
  const token = new URL(mail.link).searchParams.get("token") ?? "";
  assert.ok(token.length >= 32);
  assert.equal(JSON.stringify((await query("select * from verification")).rows).includes(token), false);
  assert.ok(cookieOf(await call(mail.link)).includes("session_token"));
  const again = await call(mail.link);
  assert.ok(again.headers.get("location")?.includes("error=INVALID_TOKEN"));
});

test("P2 auth: reset and sign-up answer the same whether or not the account exists", async () => {
  const email = await register("exists");
  const ask = async (to: string) => (await call("/request-password-reset", { body: { email: to } })).text();
  assert.equal(await ask(email), await ask(address("nobody")));
  const again = await call("/sign-up/email", { body: { email, password: "gammel-kode-1", name: "x" } });
  assert.equal(again.status, 200);
  assert.equal((await mails(email, "existing_account")).length, 1);
});

test("P2 auth: signing up again for an unconfirmed account sends a new confirmation", async () => {
  const email = address("unconfirmed");
  await call("/sign-up/email", { body: { email, password: "gammel-kode-1", name: "x" } });
  // The token is a signed timestamped value, so it only differs from the next second on.
  await new Promise((resolve) => setTimeout(resolve, 1100));
  await call("/sign-up/email", { body: { email, password: "gammel-kode-1", name: "x" } });
  assert.equal((await mails(email, "email_verification")).length, 2);
});

test("P2 auth: one client cannot block sign-in for others when no proxy is trusted", async () => {
  const email = await register("victim");
  await Promise.all(
    Array.from({ length: 60 }, (_, i) =>
      call("/sign-in/email", {
        body: { email: address(`noise${i}`), password: "forkert-kode" },
        // A single-value header used to become its own bucket in Better Auth.
        headers: { "x-forwarded-for": "198.51.100.7", [CLIENT_IP_HEADER]: "198.51.100.7" },
      }),
    ),
  );
  assert.equal((await signIn(email, "gammel-kode-1")).status, 200);
});

test("P2 auth: guesses against one account are stopped, also with forged headers and form encoding", async () => {
  const email = await register("target");
  __resetRateLimitForTests();
  const statuses: number[] = [];
  for (let i = 0; i < 12; i++) {
    const headers = { "x-forwarded-for": `203.0.113.${i}`, "x-real-ip": `203.0.113.${i}`, "cf-connecting-ip": `203.0.113.${i}` };
    const guess = { email: i % 3 ? email : email.toUpperCase(), password: `gaet-nummer-${i}` };
    statuses.push((await call("/sign-in/email", i % 2 ? { form: guess, headers } : { body: guess, headers })).status);
  }
  assert.equal(statuses.slice(0, 10).includes(429), false);
  assert.deepEqual(statuses.slice(10), [429, 429]);
});

async function behindCloudflare(work: (from: (ip: string, to: string, password: string) => Promise<number>) => Promise<void>) {
  process.env.EDUARS_TRUST_PROXY = "cloudflare";
  try {
    await work(async (ip, to, password) => {
      const headers = { "cf-connecting-ip": ip, "x-forwarded-for": "10.1.1.1" };
      return (await call("/sign-in/email", { body: { email: to, password }, headers })).status;
    });
  } finally {
    delete process.env.EDUARS_TRUST_PROXY;
  }
}

test("P2 auth: a whole school behind one IP can sign in at the same time", async () => {
  const email = await register("school");
  await behindCloudflare(async (from) => {
    const statuses = await Promise.all(Array.from({ length: 80 }, (_, i) => from("203.0.113.60", address(`colleague${i}`), "kode-kode-1")));
    assert.equal(statuses.includes(429), false);
    assert.equal(await from("203.0.113.60", email, "gammel-kode-1"), 200);
  });
});

test("P2 auth: guessing from one IP does not lock the owner out from another", async () => {
  const email = await register("owner");
  await behindCloudflare(async (from) => {
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push(await from("203.0.113.70", email, `gaet-nummer-${i}`));
    assert.deepEqual(statuses.slice(9), [401, 429, 429]);
    assert.equal(await from("203.0.113.71", email, "gammel-kode-1"), 200);
    const ip = await query<{ ipAddress: string }>(
      'select s."ipAddress" from session s join "user" u on u.id = s."userId" where u.email = $1 order by s."createdAt" desc limit 1',
      [email],
    );
    assert.equal(ip.rows[0].ipAddress, "203.0.113.71");
  });
});

test("P2 auth: guessing spread over many IPs still hits the account total, and one IP has a ceiling", async () => {
  await behindCloudflare(async (from) => {
    const spread = await Promise.all(Array.from({ length: 55 }, (_, i) => from(`198.51.100.${i + 1}`, address("spread"), "forkert-kode")));
    assert.equal(spread.filter((status) => status === 429).length, 5);
    const flood = await Promise.all(Array.from({ length: 130 }, (_, i) => from("203.0.113.80", address(`flood${i}`), "forkert-kode")));
    assert.equal(flood.filter((status) => status === 429).length, 10);
  });
});

test("P2 auth: each proxy setting reads exactly one source", () => {
  const all = new Request(base, {
    headers: { "cf-connecting-ip": "203.0.113.1", "x-real-ip": "203.0.113.2", "x-forwarded-for": "1.1.1.1, 203.0.113.3" },
  });
  assert.equal(clientIpFromRequest(all, { trustProxy: false }), "direct");
  assert.equal(clientIpFromRequest(all, { trustProxy: "cloudflare" }), "203.0.113.1");
  assert.equal(clientIpFromRequest(all, { trustProxy: "x-real-ip" }), "203.0.113.2");
  assert.equal(clientIpFromRequest(all, { trustProxy: "x-forwarded-for" }), "203.0.113.3");
  assert.equal(clientIpFromRequest(all, { trustProxy: true }), "direct", "headers that disagree are not trusted");
  const noCf = new Request(base, { headers: { "x-real-ip": "203.0.113.2", "x-forwarded-for": "203.0.113.3" } });
  assert.equal(clientIpFromRequest(noCf, { trustProxy: "cloudflare" }), "direct", "no fallback to a forgeable header");
  assert.equal(ipKey("2001:db8:1:2:aaaa::1"), ipKey("2001:DB8:1:2:bbbb:0:0:9"));
  assert.notEqual(ipKey("2001:db8:1:2::1"), ipKey("2001:db8:1:3::1"));
});

test("P2 auth: the internal IP header can only come from us", () => {
  const forged = new Request(`${base}/api/auth/x`, { headers: { [CLIENT_IP_HEADER]: "1.2.3.4", "x-forwarded-for": "1.2.3.4" } });
  assert.equal(withTrustedClientIp(forged).headers.get(CLIENT_IP_HEADER), null);
  process.env.EDUARS_TRUST_PROXY = "1";
  try {
    const chain = new Request(`${base}/api/auth/x`, { headers: { [CLIENT_IP_HEADER]: "1.2.3.4", "x-forwarded-for": "1.2.3.4, 198.51.100.9" } });
    assert.equal(withTrustedClientIp(chain).headers.get(CLIENT_IP_HEADER), "198.51.100.9");
    const junk = new Request(`${base}/api/auth/x`, { headers: { "x-real-ip": "not-an-ip" } });
    assert.equal(withTrustedClientIp(junk).headers.get(CLIENT_IP_HEADER), null);
  } finally {
    delete process.env.EDUARS_TRUST_PROXY;
  }
});

test("P2 auth: works with the server runtime's own request object, body included", async () => {
  const real = new Request(`${base}/api/auth/x`, { method: "POST", body: "indhold", headers: { "x-test": "1" } });
  // Nitro passes an object with the Request interface that is not a native Request.
  const runtimeRequest = { url: real.url, method: real.method, headers: real.headers, body: real.body, signal: real.signal } as Request;
  const copy = withTrustedClientIp(runtimeRequest);
  assert.equal(copy.headers.get("x-test"), "1");
  assert.equal(await copy.text(), "indhold");
});

test("P2 auth: a short-window check does not reset a bucket with a longer window", () => {
  const start = 1_800_000_000_000;
  const hour = { max: 1, windowMs: 3_600_000 };
  assert.equal(checkRateLimit("long", "k", hour, start).allowed, true);
  checkRateLimit("short", "k", { max: 1, windowMs: 1000 }, start + 120_000);
  assert.equal(checkRateLimit("long", "k", hour, start + 121_000).allowed, false);
});

test("P2 auth: the reset link never leaves our own site", () => {
  const link = passwordResetLink(`${base}/api/auth/reset-password/T?callbackURL=${encodeURIComponent("https://evil.test/da-dk/")}`, "T");
  assert.equal(link, `${base}/da-dk/konto/nulstil/#token=T`);
  assert.ok(auth);
});
