import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import test from "node:test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

// Configure mock OIDC test mode BEFORE importing auth.server.ts.
process.env.EDUARS_OIDC_TEST_MODE = "1";
process.env.GOOGLE_OAUTH_CLIENT_ID = "test-google-client-id";
process.env.GOOGLE_OAUTH_CLIENT_SECRET = "test-google-client-secret";
process.env.MICROSOFT_OAUTH_CLIENT_ID = "test-ms-client-id";
process.env.MICROSOFT_OAUTH_CLIENT_SECRET = "test-ms-client-secret";
process.env.MICROSOFT_OAUTH_TENANT_ID = "common";

type TokenOverride = {
  sub?: string;
  oid?: string;
  tid?: string;
  email?: string;
  name?: string;
  email_verified?: boolean;
  xms_edov?: number | boolean;
  nonce?: string;
  iss?: string;
  aud?: string;
  expOffsetSec?: number;
  useWrongKey?: boolean;
};

type IssuedCode = {
  provider: "google" | "microsoft";
  codeChallenge: string;
  nonce: string;
  redirectUri: string;
  scope: string;
  used: boolean;
  override: TokenOverride;
};

async function startMockOidcServer() {
  const goodKeys = await generateKeyPair("RS256");
  const wrongKeys = await generateKeyPair("RS256");
  const publicJwk = await exportJWK(goodKeys.publicKey);
  publicJwk.kid = "mock-key-1";
  publicJwk.alg = "RS256";
  publicJwk.use = "sig";

  const codes = new Map<string, IssuedCode>();
  let nextOverride: TokenOverride = {};
  let lastAuthorizeParams: URLSearchParams | null = null;
  let seq = 0;

  let baseUrl = "";

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url || "/", baseUrl || "http://127.0.0.1");

    if (url.pathname === "/google/jwks" || url.pathname === "/microsoft/common/discovery/v2.0/keys") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ keys: [publicJwk] }));
      return;
    }

    if (url.pathname === "/google/authorize" || url.pathname === "/microsoft/common/oauth2/v2.0/authorize") {
      const provider = url.pathname.startsWith("/google") ? "google" : "microsoft";
      lastAuthorizeParams = url.searchParams;
      const code = `mock-code-${++seq}`;
      codes.set(code, {
        provider,
        codeChallenge: url.searchParams.get("code_challenge") || "",
        nonce: url.searchParams.get("nonce") || "",
        redirectUri: url.searchParams.get("redirect_uri") || "",
        scope: url.searchParams.get("scope") || "",
        used: false,
        override: { ...nextOverride },
      });
      nextOverride = {};
      const redirect = new URL(url.searchParams.get("redirect_uri") || "");
      redirect.searchParams.set("code", code);
      redirect.searchParams.set("state", url.searchParams.get("state") || "");
      res.writeHead(302, { location: redirect.toString() });
      res.end();
      return;
    }

    if (url.pathname === "/google/token" || url.pathname === "/microsoft/common/oauth2/v2.0/token") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      const body = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
      const code = body.get("code") || "";
      const codeVerifier = body.get("code_verifier") || "";
      const entry = codes.get(code);
      if (!entry || entry.used) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "invalid_grant" }));
        return;
      }
      const computedChallenge = createHash("sha256").update(codeVerifier).digest("base64url");
      if (!codeVerifier || computedChallenge !== entry.codeChallenge) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "invalid_grant", error_description: "pkce_mismatch" }));
        return;
      }
      entry.used = true;

      const ov = entry.override;
      const now = Math.floor(Date.now() / 1000);
      const isGoogle = entry.provider === "google";
      const tid = ov.tid ?? "11111111-2222-3333-4444-555555555555";
      const oid = ov.oid ?? "aaaa-bbbb-cccc-dddd";
      const iss = ov.iss ?? (isGoogle ? `${baseUrl}/google` : `${baseUrl}/microsoft/${tid}/v2.0`);
      const aud = ov.aud ?? (isGoogle ? "test-google-client-id" : "test-ms-client-id");
      const exp = now + (ov.expOffsetSec ?? 600);
      const iat = ov.expOffsetSec && ov.expOffsetSec < 0 ? exp - 600 : now;

      const claims: Record<string, unknown> = {
        sub: ov.sub ?? (isGoogle ? "google-sub-1" : "ms-sub-1"),
        email: ov.email ?? (isGoogle ? "google.teacher@example.test" : "ms.teacher@example.test"),
        name: ov.name ?? "Test Lærer",
        nonce: ov.nonce !== undefined ? ov.nonce : entry.nonce,
      };
      if (isGoogle) {
        claims.email_verified = ov.email_verified !== undefined ? ov.email_verified : true;
      } else {
        claims.tid = tid;
        claims.oid = oid;
        if (ov.xms_edov !== undefined) claims.xms_edov = ov.xms_edov;
      }

      const signingKey = ov.useWrongKey ? wrongKeys.privateKey : goodKeys.privateKey;
      const idToken = await new SignJWT(claims)
        .setProtectedHeader({ alg: "RS256", kid: "mock-key-1" })
        .setIssuer(iss)
        .setAudience(aud)
        .setIssuedAt(iat)
        .setExpirationTime(exp)
        .sign(signingKey);

      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          access_token: "mock-provider-access-token-should-not-be-stored",
          refresh_token: "mock-provider-refresh-token-should-not-be-stored",
          token_type: "Bearer",
          expires_in: 3600,
          id_token: idToken,
          scope: entry.scope,
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end("not found");
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("mock-oidc-bind-failed");
  baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    setNextOverride(ov: TokenOverride) {
      nextOverride = ov;
    },
    getLastAuthorizeParams() {
      return lastAuthorizeParams;
    },
    close() {
      server.closeAllConnections?.();
      return new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

class CookieJar {
  private cookies = new Map<string, string>();

  ingest(res: Response) {
    const setCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const pair = raw.split(";")[0];
      const eq = pair.indexOf("=");
      if (eq < 1) continue;
      const name = pair.slice(0, eq).trim();
      const val = pair.slice(eq + 1).trim();
      if (!val) this.cookies.delete(name);
      else this.cookies.set(name, val);
    }
  }

  header(): string {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

const mock = await startMockOidcServer();
process.env.EDUARS_TEST_GOOGLE_ISSUER_URL = `${mock.baseUrl}/google`;
process.env.EDUARS_TEST_MICROSOFT_AUTHORITY_URL = `${mock.baseUrl}/microsoft`;

const { handleAuthRequest } = await import("../src/server/auth.server.ts");
const { query, getPool } = await import("../src/server/db.server.ts");
const { isTestFlagAllowed } = await import("../src/server/env.server.ts");
const { enabledOidcProviders, isMicrosoftEmailVerified, isSafeRedirectUrl, isValidMicrosoftTenantId, verifyMicrosoftOidcIdToken } = await import("../src/server/oidc.server.ts");
const { enforceAuthLimits } = await import("../src/server/auth-guard.server.ts");
const { __resetRateLimitForTests } = await import("../src/server/rate-limit.server.ts");
const { redactSecrets } = await import("../src/server/redact.ts");
const { ensurePersonalWorkspace } = await import("../src/server/authz.server.ts");
const { loadWorkspace, saveWorkspace } = await import("../src/server/workspace.server.ts");
const { entitlementsFor } = await import("../src/server/entitlements.server.ts");
const { emptyState } = await import("../src/lib/classroom/storage.ts");

const BASE = process.env.BETTER_AUTH_URL || "http://127.0.0.1:4177";

async function authCall(path: string, init: { method?: string; body?: unknown; jar?: CookieJar; ip?: string } = {}) {
  const headers: Record<string, string> = { origin: BASE };
  if (init.body !== undefined) headers["content-type"] = "application/json";
  const cookieHeader = init.jar?.header();
  if (cookieHeader) headers.cookie = cookieHeader;
  const req = new Request(`${BASE}${path}`, {
    method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const res = await handleAuthRequest(req);
  init.jar?.ingest(res);
  return res;
}

async function runOidcFlow(
  provider: "google" | "microsoft",
  override: TokenOverride,
  opts: { linkJar?: CookieJar; tamperState?: boolean; replay?: boolean } = {},
) {
  const jar = opts.linkJar ?? new CookieJar();
  mock.setNextOverride(override);
  const startPath = opts.linkJar ? "/api/auth/link-social" : "/api/auth/sign-in/social";
  const startRes = await authCall(startPath, {
    jar,
    body: {
      provider,
      callbackURL: "/da-dk/konto/",
      errorCallbackURL: "/da-dk/konto/",
      disableRedirect: true,
    },
  });
  assert.equal(startRes.status, 200, `start ${startPath} failed: ${await startRes.clone().text()}`);
  const startJson = (await startRes.json()) as { url: string };
  const authzUrl = new URL(startJson.url);

  // Hit mock authorize endpoint -> redirects back to Eduars callback with code & state.
  const idpRes = await fetch(authzUrl, { redirect: "manual" });
  assert.equal(idpRes.status, 302);
  const callbackLoc = new URL(idpRes.headers.get("location") || "");
  if (opts.tamperState) callbackLoc.searchParams.set("state", "tampered-state-value");

  const cbRes = await authCall(callbackLoc.pathname + callbackLoc.search, { method: "GET", jar });
  let replayRes: Response | null = null;
  if (opts.replay) {
    replayRes = await authCall(callbackLoc.pathname + callbackLoc.search, { method: "GET", jar });
  }
  return { jar, authzUrl, cbRes, replayRes, callbackLoc };
}

async function cleanupTestUsers(emails: string[]) {
  for (const email of emails) {
    await query(`delete from mail_outbox where lower(to_email) = lower($1)`, [email]);
    const u = await query<{ id: string }>(`select id from "user" where lower(email) = lower($1)`, [email]);
    for (const row of u.rows) {
      await query(`delete from entitlements where subject_type = 'user' and subject_id = $1`, [row.id]);
      await query(`delete from workspaces where owner_user_id = $1`, [row.id]);
      await query(`delete from "user" where id = $1`, [row.id]);
    }
  }
}

const TEST_EMAILS = [
  "oidc.google.happy@example.test",
  "oidc.google.renamed@example.test",
  "oidc.ms.verified@example.test",
  "oidc.ms.unverified@example.test",
  "oidc.local.teacher@example.test",
  "oidc.pretakeover@example.test",
  "oidc.other.user@example.test",
];

test.before(async () => {
  await cleanupTestUsers(TEST_EMAILS);
});

test.after(async () => {
  try {
    await cleanupTestUsers(TEST_EMAILS);
  } finally {
    await mock.close().catch(() => {});
    await getPool().end().catch(() => {});
    setTimeout(() => process.exit(0), 50).unref();
  }
});

test("OIDC test override is impossible to enable in production", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevEduarsEnv = process.env.EDUARS_ENV;
  try {
    process.env.NODE_ENV = "production";
    assert.equal(isTestFlagAllowed("EDUARS_OIDC_TEST_MODE"), false);
    process.env.NODE_ENV = "development";
    process.env.EDUARS_ENV = "production";
    assert.equal(isTestFlagAllowed("EDUARS_OIDC_TEST_MODE"), false);
    delete process.env.EDUARS_ENV;
    assert.equal(isTestFlagAllowed("EDUARS_OIDC_TEST_MODE"), true);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    if (prevEduarsEnv === undefined) delete process.env.EDUARS_ENV;
    else process.env.EDUARS_ENV = prevEduarsEnv;
  }
});

test("Providers are hidden when env vars are unset", () => {
  const gId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const mId = process.env.MICROSOFT_OAUTH_CLIENT_ID;
  try {
    delete process.env.GOOGLE_OAUTH_CLIENT_ID;
    delete process.env.MICROSOFT_OAUTH_CLIENT_ID;
    assert.deepEqual(enabledOidcProviders(), []);
  } finally {
    process.env.GOOGLE_OAUTH_CLIENT_ID = gId;
    process.env.MICROSOFT_OAUTH_CLIENT_ID = mId;
  }
  assert.deepEqual(enabledOidcProviders(), ["google", "microsoft"]);
});

test("Google happy path: PKCE S256, state, nonce, strict scopes, immutable sub, zero tokens stored", async () => {
  const { jar, authzUrl, cbRes } = await runOidcFlow("google", {
    sub: "google-immutable-sub-101",
    email: "oidc.google.happy@example.test",
    name: "Anna Google",
    email_verified: true,
  });

  // Verify exact OIDC parameters and minimal scopes.
  assert.equal(authzUrl.searchParams.get("response_type"), "code");
  assert.equal(authzUrl.searchParams.get("code_challenge_method"), "S256");
  assert.ok((authzUrl.searchParams.get("code_challenge") || "").length >= 43);
  assert.ok((authzUrl.searchParams.get("state") || "").length >= 16);
  assert.ok((authzUrl.searchParams.get("nonce") || "").length >= 16);
  assert.equal(authzUrl.searchParams.get("scope"), "openid email profile");

  assert.equal(cbRes.status, 302);
  assert.equal(cbRes.headers.get("location"), "/da-dk/konto/");

  const sessionRes = await authCall("/api/auth/get-session", { method: "GET", jar });
  const sessionData = (await sessionRes.json()) as { user: { id: string; email: string; emailVerified: boolean; image?: string | null } };
  assert.equal(sessionData.user.email, "oidc.google.happy@example.test");
  assert.equal(sessionData.user.emailVerified, true);
  assert.equal(sessionData.user.image ?? null, null, "must not store external Google profile picture URLs");

  // Verify account row uses immutable sub and stores NO OAuth tokens.
  const acc = await query<{ accountId: string; accessToken: string | null; refreshToken: string | null; idToken: string | null }>(
    `select "accountId", "accessToken", "refreshToken", "idToken" from account where "userId" = $1 and "providerId" = 'google'`,
    [sessionData.user.id],
  );
  assert.equal(acc.rows.length, 1);
  assert.equal(acc.rows[0].accountId, "google-immutable-sub-101");
  assert.equal(acc.rows[0].accessToken, null);
  assert.equal(acc.rows[0].refreshToken, null);
  assert.equal(acc.rows[0].idToken, null);

  // Returning sign-in with same immutable sub (even if email changed) keeps same user.id.
  const second = await runOidcFlow("google", {
    sub: "google-immutable-sub-101",
    email: "oidc.google.renamed@example.test",
    email_verified: true,
  });
  assert.equal(second.cbRes.status, 302);
  assert.equal(second.cbRes.headers.get("location"), "/da-dk/konto/");
  const secondSess = (await (await authCall("/api/auth/get-session", { method: "GET", jar: second.jar })).json()) as {
    user: { id: string };
  };
  assert.equal(secondSess.user.id, sessionData.user.id);
});

test("Microsoft happy path: strict scopes (no User.Read/offline_access), tid:oid subject, xms_edov verification", async () => {
  const verified = await runOidcFlow("microsoft", {
    tid: "aaaaaaaa-1111-2222-3333-444444444444",
    oid: "bbbbbbbb-5555-6666-7777-888888888888",
    email: "oidc.ms.verified@example.test",
    name: "Mads Microsoft",
    xms_edov: 1,
  });

  assert.equal(verified.authzUrl.searchParams.get("scope"), "openid email profile");
  assert.ok(!verified.authzUrl.searchParams.get("scope")?.includes("User.Read"));
  assert.ok(!verified.authzUrl.searchParams.get("scope")?.includes("offline_access"));
  assert.equal(verified.authzUrl.searchParams.get("code_challenge_method"), "S256");
  assert.ok((verified.authzUrl.searchParams.get("nonce") || "").length >= 16);

  assert.equal(verified.cbRes.status, 302);
  assert.equal(verified.cbRes.headers.get("location"), "/da-dk/konto/");

  const sess = (await (await authCall("/api/auth/get-session", { method: "GET", jar: verified.jar })).json()) as {
    user: { id: string; emailVerified: boolean };
  };
  assert.equal(sess.user.emailVerified, true);

  const acc = await query<{ accountId: string; accessToken: string | null; refreshToken: string | null; idToken: string | null }>(
    `select "accountId", "accessToken", "refreshToken", "idToken" from account where "userId" = $1 and "providerId" = 'microsoft'`,
    [sess.user.id],
  );
  assert.equal(acc.rows.length, 1);
  assert.equal(acc.rows[0].accountId, "aaaaaaaa-1111-2222-3333-444444444444:bbbbbbbb-5555-6666-7777-888888888888");
  assert.equal(acc.rows[0].accessToken, null);
  assert.equal(acc.rows[0].refreshToken, null);
  assert.equal(acc.rows[0].idToken, null);

  // Only xms_edov is trusted for Microsoft email verification (drop email_verified / verified_primary_email fallbacks).
  assert.equal(isMicrosoftEmailVerified({ email: "a@b.dk" }), false);
  assert.equal(isMicrosoftEmailVerified({ email: "a@b.dk", xms_edov: 0 }), false);
  assert.equal(isMicrosoftEmailVerified({ email: "a@b.dk", email_verified: true }), false);
  assert.equal(isMicrosoftEmailVerified({ email: "a@b.dk", verified_primary_email: ["a@b.dk"] }), false);
  assert.equal(isMicrosoftEmailVerified({ email: "a@b.dk", xms_edov: 1 }), true);

  // Unverified Microsoft OIDC sign-up is rejected outright (closes reverse pre-account takeover).
  const unverified = await runOidcFlow("microsoft", {
    tid: "aaaaaaaa-1111-2222-3333-444444444444",
    oid: "cccccccc-9999-0000-1111-222222222222",
    email: "oidc.ms.unverified@example.test",
  });
  assert.equal(unverified.cbRes.status, 302);
  assert.match(unverified.cbRes.headers.get("location") || "", /error=oidc_email_not_verified/);
  const unvUserCount = await query<{ cnt: string }>(`select count(*)::text as cnt from "user" where lower(email) = 'oidc.ms.unverified@example.test'`);
  assert.equal(unvUserCount.rows[0].cnt, "0", "unverified OIDC sign-up must not create a user row");
  const unvSessRes = await authCall("/api/auth/get-session", { method: "GET", jar: unverified.jar });
  assert.equal(await unvSessRes.json(), null, "unverified OIDC sign-up must not issue a session");
});

test("Security rejections: bad state, bad nonce, bad signature, wrong iss, wrong aud, expired token, replayed code, open redirect", async () => {
  // 1. Bad state
  const badState = await runOidcFlow("google", { sub: "g-bad-state", email: "bad1@example.test" }, { tamperState: true });
  assert.equal(badState.cbRes.status, 302);
  assert.match(badState.cbRes.headers.get("location") || "", /error=state_mismatch/);

  // 2. Bad nonce
  const badNonce = await runOidcFlow("google", { sub: "g-bad-nonce", email: "bad2@example.test", nonce: "wrong-nonce" });
  assert.equal(badNonce.cbRes.status, 302);
  assert.match(badNonce.cbRes.headers.get("location") || "", /error=unable_to_get_user_info/);

  // 3. Bad signature
  const badSig = await runOidcFlow("google", { sub: "g-bad-sig", email: "bad3@example.test", useWrongKey: true });
  assert.equal(badSig.cbRes.status, 302);
  assert.match(badSig.cbRes.headers.get("location") || "", /error=unable_to_get_user_info/);

  // 4. Wrong issuer (Google & Microsoft tenant mismatch)
  const wrongIssG = await runOidcFlow("google", { sub: "g-bad-iss", email: "bad4@example.test", iss: "https://evil.example" });
  assert.match(wrongIssG.cbRes.headers.get("location") || "", /error=unable_to_get_user_info/);

  const wrongIssMs = await runOidcFlow("microsoft", {
    tid: "11111111-2222-3333-4444-555555555555",
    oid: "bad-iss-oid",
    email: "bad5@example.test",
    iss: `${mock.baseUrl}/microsoft/99999999-9999-9999-9999-999999999999/v2.0`,
  });
  assert.match(wrongIssMs.cbRes.headers.get("location") || "", /error=unable_to_get_user_info/);

  // 5. Wrong audience
  const wrongAud = await runOidcFlow("google", { sub: "g-bad-aud", email: "bad6@example.test", aud: "other-client-id" });
  assert.match(wrongAud.cbRes.headers.get("location") || "", /error=unable_to_get_user_info/);

  // 6. Expired token
  const expired = await runOidcFlow("google", { sub: "g-expired", email: "bad7@example.test", expOffsetSec: -120 });
  assert.match(expired.cbRes.headers.get("location") || "", /error=unable_to_get_user_info/);

  // 7. Replayed code/state
  const replayed = await runOidcFlow(
    "google",
    { sub: "google-immutable-sub-101", email: "oidc.google.happy@example.test" },
    { replay: true },
  );
  assert.equal(replayed.cbRes.headers.get("location"), "/da-dk/konto/");
  assert.ok(replayed.replayRes);
  assert.match(replayed.replayRes!.headers.get("location") || "", /error=state_mismatch/);

  // 8. Open redirect blocked
  assert.equal(isSafeRedirectUrl("/da-dk/konto/", BASE), true);
  assert.equal(isSafeRedirectUrl("https://evil.example/steal", BASE), false);
  assert.equal(isSafeRedirectUrl("//evil.example/steal", BASE), false);
  assert.equal(isSafeRedirectUrl("/\\evil.example", BASE), false);

  const openRedir = await authCall("/api/auth/sign-in/social", {
    body: { provider: "google", callbackURL: "https://evil.example/phish", disableRedirect: true },
  });
  assert.equal(openRedir.status, 403);
});

test("Account linking preserves user id, workspace and entitlements; prevents nOAuth/pre-account takeover & duplicate accounts; refuses unlinking last method", async () => {
  // 1. Existing local email/password teacher with saved workspace & SkoleABC entitlement.
  const localEmail = "oidc.local.teacher@example.test";
  const signUp = await authCall("/api/auth/sign-up/email", {
    body: { email: localEmail, password: "StrongPassword123!", name: "Lokal Lærer" },
  });
  assert.equal(signUp.status, 200);
  await query(`update "user" set "emailVerified" = true where lower(email) = lower($1)`, [localEmail]);

  const localJar = new CookieJar();
  const pwLogin = await authCall("/api/auth/sign-in/email", {
    jar: localJar,
    body: { email: localEmail, password: "StrongPassword123!" },
  });
  assert.equal(pwLogin.status, 200);
  const localSess = (await (await authCall("/api/auth/get-session", { method: "GET", jar: localJar })).json()) as {
    user: { id: string };
  };
  const localUserId = localSess.user.id;

  const wsId = await ensurePersonalWorkspace(localUserId, "Lokal Lærer");
  const initialState = emptyState();
  initialState.classes.push({ id: "cls-oidc", name: "8.B Matematik", students: [{ id: "stu-1", name: "Sofie" }, { id: "stu-2", name: "Mads" }] });
  const saved = await saveWorkspace(localUserId, wsId, 0, initialState);
  assert.equal(saved.ok, true);
  await query(
    `insert into entitlements (id, subject_type, subject_id, source, status) values ('ent-oidc-1','user',$1,'skoleabc_access','active')`,
    [localUserId],
  );

  // 2. Unlinked Microsoft (nOAuth unverified email) and unlinked Google matching localEmail MUST NOT take over or create duplicate account.
  const msTakeover = await runOidcFlow("microsoft", {
    tid: "dddddddd-1111-2222-3333-444444444444",
    oid: "eeeeeeee-5555-6666-7777-888888888888",
    email: localEmail,
  });
  assert.match(msTakeover.cbRes.headers.get("location") || "", /error=account_not_linked/);

  const googleImplicit = await runOidcFlow("google", {
    sub: "google-local-sub-202",
    email: localEmail,
    email_verified: true,
  });
  assert.match(googleImplicit.cbRes.headers.get("location") || "", /error=account_not_linked/);

  const userCount = await query<{ cnt: string }>(`select count(*)::text as cnt from "user" where lower(email) = lower($1)`, [localEmail]);
  assert.equal(userCount.rows[0].cnt, "1", "must not create silent duplicate account");

  // 3. Pre-account takeover: attacker pre-registers unverified local account; OIDC login does NOT auto-link or duplicate.
  await authCall("/api/auth/sign-up/email", {
    body: { email: "oidc.pretakeover@example.test", password: "AttackerPassword123!", name: "Attacker" },
  });
  const preTakeover = await runOidcFlow("google", {
    sub: "google-victim-sub-303",
    email: "oidc.pretakeover@example.test",
    email_verified: true,
  });
  assert.match(preTakeover.cbRes.headers.get("location") || "", /error=account_not_linked/);
  const preCount = await query<{ cnt: string }>(
    `select count(*)::text as cnt from "user" where lower(email) = 'oidc.pretakeover@example.test'`,
  );
  assert.equal(preCount.rows[0].cnt, "1");

  // 4. Explicit linking from signed-in local teacher preserves user.id, workspace, and entitlements.
  const linkedGoogle = await runOidcFlow(
    "google",
    { sub: "google-local-sub-202", email: localEmail, email_verified: true },
    { linkJar: localJar },
  );
  assert.equal(linkedGoogle.cbRes.status, 302);
  assert.equal(linkedGoogle.cbRes.headers.get("location"), "/da-dk/konto/");

  // Sign in via Google in a fresh cookie jar -> lands on exact same user.id with workspace & entitlements intact!
  const googleSignIn = await runOidcFlow("google", {
    sub: "google-local-sub-202",
    email: localEmail,
    email_verified: true,
  });
  assert.equal(googleSignIn.cbRes.headers.get("location"), "/da-dk/konto/");
  const gSess = (await (await authCall("/api/auth/get-session", { method: "GET", jar: googleSignIn.jar })).json()) as {
    user: { id: string };
  };
  assert.equal(gSess.user.id, localUserId);
  const loadedWs = await loadWorkspace(localUserId, wsId);
  assert.equal(loadedWs.state.classes.some((c) => c.id === "cls-oidc"), true);
  const ents = await entitlementsFor(localUserId);
  assert.equal(ents.sources.includes("skoleabc_access"), true);

  // 5. Another user cannot steal an already-linked Google account (no auto-merge).
  const otherSignIn = await runOidcFlow("microsoft", {
    tid: "ffffffff-1111-2222-3333-444444444444",
    oid: "other-user-oid",
    email: "oidc.other.user@example.test",
    xms_edov: 1,
  });
  assert.equal(otherSignIn.cbRes.headers.get("location"), "/da-dk/konto/");
  const stealAttempt = await runOidcFlow(
    "google",
    { sub: "google-local-sub-202", email: localEmail, email_verified: true },
    { linkJar: otherSignIn.jar },
  );
  assert.match(stealAttempt.cbRes.headers.get("location") || "", /error=account_already_linked_to_different_user/);

  // 6. Unlinking last login method is refused!
  const otherAcc = await query<{ id: string }>(
    `select a.id from account a join "user" u on u.id = a."userId" where lower(u.email) = 'oidc.other.user@example.test'`,
  );
  assert.equal(otherAcc.rows.length, 1);
  const unlinkLast = await authCall("/api/auth/unlink-account", {
    jar: otherSignIn.jar,
    body: { accountId: otherAcc.rows[0].id },
  });
  assert.equal(unlinkLast.status, 400);
  const unlinkErr = (await unlinkLast.json()) as { code?: string };
  assert.equal(unlinkErr.code, "FAILED_TO_UNLINK_LAST_ACCOUNT");

  // 7. Unlinking Google succeeds when local teacher still has password login.
  const localGoogleAcc = await query<{ id: string }>(
    `select id from account where "userId" = $1 and "providerId" = 'google'`,
    [localUserId],
  );
  const unlinkOk = await authCall("/api/auth/unlink-account", {
    jar: localJar,
    body: { accountId: localGoogleAcc.rows[0].id },
  });
  assert.equal(unlinkOk.status, 200);
});

test("Auth guard covers OIDC endpoints and redactSecrets strips OIDC tokens/codes/state/nonce", () => {
  __resetRateLimitForTests();
  for (let i = 0; i < 30; i++) {
    enforceAuthLimits("/link-social", {}, "198.51.100.10");
  }
  assert.throws(() => enforceAuthLimits("/link-social", {}, "198.51.100.10"), /Too many attempts/);

  const redacted = redactSecrets("code=abc123 state=st999 nonce=nn888 id_token=eyJaaa.bbb.ccc client_secret=shhh");
  assert.ok(!redacted.includes("abc123"));
  assert.ok(!redacted.includes("st999"));
  assert.ok(!redacted.includes("nn888"));
  assert.ok(!redacted.includes("eyJaaa"));
  assert.ok(!redacted.includes("shhh"));
});

test("Reverse pre-account takeover defense-in-depth, org invite guard, and verified-user preservation", async () => {
  const { listOrgsFor, createSchoolOrg, addMemberByEmail } = await import("../src/server/org.server.ts");
  const { listRecentMailDeliveries, readLocalSinkMail } = await import("../src/server/mail.server.ts");
  async function lastLocalMailLink(email: string): Promise<string | null> {
    for (let attempt = 0; attempt < 20; attempt++) {
      const list = await listRecentMailDeliveries(25);
      const rec = list.find((r) => r.toEmail.toLowerCase() === email.toLowerCase() && (r.template === "magic_link" || r.template === "password_reset" || r.template === "verification"));
      if (rec) {
        const raw = readLocalSinkMail(rec.id);
        const match = raw?.match(/https?:\/\/[^\s<>"]+/);
        if (match) return match[0];
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    return null;
  }

  // 1. Seed an unverified user with a pre-existing Microsoft OIDC row and an attacker session.
  const victimEmail = "oidc.reverse.victim@example.test";
  const adminEmail = "oidc.invite.admin@example.test";
  await cleanupTestUsers([victimEmail, adminEmail]);

  const adminSign = await runOidcFlow("google", {
    sub: "google-admin-invite-sub",
    email: adminEmail,
    email_verified: true,
  });
  assert.equal(adminSign.cbRes.headers.get("location"), "/da-dk/konto/");
  const adminSess = (await (await authCall("/api/auth/get-session", { method: "GET", jar: adminSign.jar })).json()) as {
    user: { id: string };
  };
  const orgId = await createSchoolOrg(adminSess.user.id, "Test Skole");
  await addMemberByEmail(adminSess.user.id, orgId, victimEmail);

  const victimId = "usr_reverse_victim_test";
  await query(`delete from memberships where user_id = $1`, [victimId]);
  await query(`delete from "user" where id = $1`, [victimId]);
  await query(
    `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, 'Unverified', $2, false, now(), now())`,
    [victimId, victimEmail],
  );
  await query(
    `insert into account (id, "accountId", "providerId", "userId", "createdAt", "updatedAt") values ('acc_attacker_ms', 'att-tid:att-oid', 'microsoft', $1, now(), now())`,
    [victimId],
  );
  await query(
    `insert into session (id, "expiresAt", token, "createdAt", "updatedAt", "userId") values ('sess_attacker_1', now() + interval '1 day', 'tok_attacker_1', now(), now(), $1)`,
    [victimId],
  );

  // Unverified user MUST NOT accept email-keyed org invite.
  assert.deepEqual(await listOrgsFor(victimId), []);

  // Victim proves mailbox ownership via magic link -> pre-verification OIDC link & attacker session MUST be stripped.
  const mlReq = await authCall("/api/auth/sign-in/magic-link", {
    body: { email: victimEmail, callbackURL: "/da-dk/konto/" },
  });
  assert.equal(mlReq.status, 200);
  const mlLink = await lastLocalMailLink(victimEmail);
  assert.ok(mlLink, "magic link should be recorded in local mail outbox");
  const mlUrl = new URL(mlLink!);
  const victimJar = new CookieJar();
  const mlVerify = await authCall(mlUrl.pathname + mlUrl.search, { method: "GET", jar: victimJar });
  assert.equal(mlVerify.status, 302);

  const msAfter = await query<{ cnt: string }>(
    `select count(*)::text as cnt from account where "userId" = $1 and "providerId" = 'microsoft'`,
    [victimId],
  );
  assert.equal(msAfter.rows[0].cnt, "0", "pre-verification OIDC link must be removed when mailbox owner verifies");

  const attSessAfter = await query<{ cnt: string }>(`select count(*)::text as cnt from session where id = 'sess_attacker_1'`);
  assert.equal(attSessAfter.rows[0].cnt, "0", "attacker pre-verification session must be revoked");

  // Now that victim is verified, victim CAN accept the org invite.
  const orgsAfter = await listOrgsFor(victimId);
  assert.equal(orgsAfter.some((o) => o.id === orgId), true);

  // 2. Password reset on an unverified user also strips any pre-verification OIDC link.
  const resetEmail = "oidc.reverse.reset@example.test";
  await cleanupTestUsers([resetEmail]);
  await authCall("/api/auth/sign-up/email", {
    body: { email: resetEmail, password: "InitialPassword123!", name: "Reset Victim" },
  });
  const resetUser = await query<{ id: string }>(`select id from "user" where lower(email) = lower($1)`, [resetEmail]);
  const resetUserId = resetUser.rows[0].id;
  await query(
    `insert into account (id, "accountId", "providerId", "userId", "createdAt", "updatedAt") values ('acc_attacker_ms_reset', 'att-tid:att-oid-2', 'microsoft', $1, now(), now())`,
    [resetUserId],
  );
  await authCall("/api/auth/request-password-reset", {
    body: { email: resetEmail, redirectTo: "/da-dk/konto/" },
  });
  const resetLink = await lastLocalMailLink(resetEmail);
  assert.ok(resetLink);
  const resetToken = new URL(resetLink!).hash.replace(/^#token=/, "");
  const resetRes = await authCall("/api/auth/reset-password", {
    body: { newPassword: "NewStrongPassword123!", token: decodeURIComponent(resetToken) },
  });
  assert.equal(resetRes.status, 200);
  const msAfterReset = await query<{ cnt: string }>(
    `select count(*)::text as cnt from account where "userId" = $1 and "providerId" = 'microsoft'`,
    [resetUserId],
  );
  assert.equal(msAfterReset.rows[0].cnt, "0", "pre-verification OIDC link must be removed on password reset");

  // 3. An ALREADY-verified user with a linked Google account keeps their link when using magic link.
  const mlAdminReq = await authCall("/api/auth/sign-in/magic-link", {
    body: { email: adminEmail, callbackURL: "/da-dk/konto/" },
  });
  assert.equal(mlAdminReq.status, 200);
  const mlAdminLink = await lastLocalMailLink(adminEmail);
  assert.ok(mlAdminLink);
  const mlAdminUrl = new URL(mlAdminLink!);
  await authCall(mlAdminUrl.pathname + mlAdminUrl.search, { method: "GET", jar: new CookieJar() });
  const adminGoogleAfter = await query<{ cnt: string }>(
    `select count(*)::text as cnt from account where "userId" = $1 and "providerId" = 'google'`,
    [adminSess.user.id],
  );
  assert.equal(adminGoogleAfter.rows[0].cnt, "1", "verified user must keep linked Google account on magic link login");

  await query(`delete from organization_invites where organization_id = $1`, [orgId]);
  await query(`delete from organizations where id = $1`, [orgId]);
  await cleanupTestUsers([victimEmail, adminEmail, resetEmail]);
});

test("Session freshness is enforced only on OIDC link/unlink (15m), not breaking deleteUser (24h default)", async () => {
  const email = "oidc.freshness.user@example.test";
  await cleanupTestUsers([email]);

  const gLogin = await runOidcFlow("google", {
    sub: "google-freshness-sub-1",
    email,
    email_verified: true,
  });
  assert.equal(gLogin.cbRes.headers.get("location"), "/da-dk/konto/");
  const sess = (await (await authCall("/api/auth/get-session", { method: "GET", jar: gLogin.jar })).json()) as {
    user: { id: string };
  };
  const acc = await query<{ id: string }>(`select id from account where "userId" = $1`, [sess.user.id]);

  // Backdate session createdAt by 20 minutes (> 15m OIDC freshAge, < 24h default freshAge).
  await query(`update session set "createdAt" = now() - interval '20 minutes' where "userId" = $1`, [sess.user.id]);

  const staleLink = await authCall("/api/auth/link-social", {
    jar: gLogin.jar,
    body: { provider: "microsoft", callbackURL: "/da-dk/konto/", errorCallbackURL: "/da-dk/konto/?oidc=1", disableRedirect: true },
  });
  assert.equal(staleLink.status, 403);
  assert.equal(((await staleLink.json()) as { code?: string }).code, "SESSION_IS_NOT_FRESH");

  const staleUnlink = await authCall("/api/auth/unlink-account", {
    jar: gLogin.jar,
    body: { accountId: acc.rows[0].id },
  });
  assert.equal(staleUnlink.status, 403);
  assert.equal(((await staleUnlink.json()) as { code?: string }).code, "SESSION_IS_NOT_FRESH");

  // OIDC-only user (no password) can still delete their account on a 20-minute-old session (within 24h default freshAge).
  const delRes = await authCall("/api/auth/delete-user", {
    jar: gLogin.jar,
    body: {},
  });
  assert.equal(delRes.status, 200);
  const remaining = await query<{ cnt: string }>(`select count(*)::text as cnt from "user" where id = $1`, [sess.user.id]);
  assert.equal(remaining.rows[0].cnt, "0");
});

test("Magic-link-only user (0 account rows) can link Google and cannot unlink sole account", async () => {
  const { listRecentMailDeliveries, readLocalSinkMail } = await import("../src/server/mail.server.ts");
  async function lastLocalMailLink(email: string): Promise<string | null> {
    for (let attempt = 0; attempt < 20; attempt++) {
      const list = await listRecentMailDeliveries(25);
      const rec = list.find((r) => r.toEmail.toLowerCase() === email.toLowerCase() && r.template === "magic_link");
      if (rec) {
        const raw = readLocalSinkMail(rec.id);
        const match = raw?.match(/https?:\/\/[^\s<>"]+/);
        if (match) return match[0];
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    return null;
  }
  const email = "oidc.magiclink.only@example.test";
  await cleanupTestUsers([email]);

  const mlReq = await authCall("/api/auth/sign-in/magic-link", {
    body: { email, callbackURL: "/da-dk/konto/" },
  });
  assert.equal(mlReq.status, 200);
  const mlLink = await lastLocalMailLink(email);
  assert.ok(mlLink);
  const mlJar = new CookieJar();
  const mlUrl = new URL(mlLink!);
  await authCall(mlUrl.pathname + mlUrl.search, { method: "GET", jar: mlJar });
  const sess = (await (await authCall("/api/auth/get-session", { method: "GET", jar: mlJar })).json()) as {
    user: { id: string };
  };
  const beforeAcc = await query<{ cnt: string }>(`select count(*)::text as cnt from account where "userId" = $1`, [sess.user.id]);
  assert.equal(beforeAcc.rows[0].cnt, "0");

  // Link Google explicitly
  const linked = await runOidcFlow("google", { sub: "google-ml-only-sub", email, email_verified: true }, { linkJar: mlJar });
  assert.equal(linked.cbRes.headers.get("location"), "/da-dk/konto/");
  const afterAcc = await query<{ id: string }>(`select id from account where "userId" = $1`, [sess.user.id]);
  assert.equal(afterAcc.rows.length, 1);

  // Unlinking the sole account row is blocked by allowUnlinkingAll: false
  const unlink = await authCall("/api/auth/unlink-account", {
    jar: mlJar,
    body: { accountId: afterAcc.rows[0].id },
  });
  assert.equal(unlink.status, 400);
  assert.equal(((await unlink.json()) as { code?: string }).code, "FAILED_TO_UNLINK_LAST_ACCOUNT");

  await cleanupTestUsers([email]);
});

test("Callback rate limit (/callback/:id) is enforced end-to-end through handleAuthRequest", async () => {
  __resetRateLimitForTests();
  const prevTrust = process.env.EDUARS_TRUST_PROXY;
  process.env.EDUARS_TRUST_PROXY = "1";
  try {
    let hit429 = false;
    for (let i = 0; i < 125; i++) {
      const req = new Request(`${BASE}/api/auth/callback/google?state=bad&code=bad`, {
        method: "GET",
        headers: { "x-forwarded-for": "198.51.100.77" },
      });
      const res = await handleAuthRequest(req);
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, "GET /api/auth/callback/google must hit 429 via /callback/:id IP rule");
  } finally {
    if (prevTrust === undefined) delete process.env.EDUARS_TRUST_PROXY;
    else process.env.EDUARS_TRUST_PROXY = prevTrust;
    __resetRateLimitForTests();
  }
});

test("MICROSOFT_OAUTH_TENANT_ID validation rejects domains/paths and JWKS key issuer mismatch is rejected", async () => {
  assert.equal(isValidMicrosoftTenantId("common"), true);
  assert.equal(isValidMicrosoftTenantId("organizations"), true);
  assert.equal(isValidMicrosoftTenantId("consumers"), true);
  assert.equal(isValidMicrosoftTenantId("aaaaaaaa-1111-2222-3333-444444444444"), true);
  assert.equal(isValidMicrosoftTenantId("contoso.onmicrosoft.com"), false);
  assert.equal(isValidMicrosoftTenantId("../evil"), false);
  assert.equal(isValidMicrosoftTenantId("common/evil"), false);
  assert.equal(isValidMicrosoftTenantId("common?x=1"), false);
  assert.equal(isValidMicrosoftTenantId(""), false);

  // Spin up a mini JWKS server where the JWK carries a mismatched issuer claim.
  const pair = await generateKeyPair("RS256");
  const jwk = await exportJWK(pair.publicKey);
  jwk.kid = "issuer-bound-kid";
  jwk.alg = "RS256";
  jwk.use = "sig";
  (jwk as Record<string, unknown>).issuer = "https://login.microsoftonline.com/99999999-9999-9999-9999-999999999999/v2.0";

  const jwksSrv = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ keys: [jwk] }));
  });
  await new Promise<void>((r) => jwksSrv.listen(0, "127.0.0.1", () => r()));
  const addr = jwksSrv.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  try {
    const tid = "aaaaaaaa-1111-2222-3333-444444444444";
    const authority = `http://127.0.0.1:${port}`;
    const token = await new SignJWT({
      sub: "sub-1",
      tid,
      oid: "oid-1",
      email: "a@b.dk",
      xms_edov: 1,
      nonce: "n123",
    })
      .setProtectedHeader({ alg: "RS256", kid: "issuer-bound-kid" })
      .setIssuer(`${authority}/${tid}/v2.0`)
      .setAudience("test-ms-client-id")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(pair.privateKey);

    const verified = await verifyMicrosoftOidcIdToken({
      idToken: token,
      clientId: "test-ms-client-id",
      expectedNonce: "n123",
      jwksUrl: `${authority}/keys`,
      authority,
      tenant: "common",
    });
    assert.equal(verified, null, "JWK issuer mismatch must reject token");
  } finally {
    jwksSrv.closeAllConnections?.();
    await new Promise<void>((r) => jwksSrv.close(() => r()));
  }
});
