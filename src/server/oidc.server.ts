import { createAuthorizationURL, validateAuthorizationCode, type BetterAuthPlugin } from "better-auth";
import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTPayload } from "jose";
import { isProductionMode, isTestFlagAllowed, optionalEnv } from "./env.server";

export type OidcProviderId = "google" | "microsoft";
type OAuthProvider = Parameters<NonNullable<BetterAuthPlugin["init"]>>[0]["socialProviders"][number];

const STRICT_OIDC_SCOPES = ["openid", "email", "profile"] as const;
const ID_TOKEN_ALGORITHMS = ["RS256"] as const;
const ID_TOKEN_MAX_AGE = "1h";
const ID_TOKEN_CLOCK_TOLERANCE_SECONDS = 30;
const ID_TOKEN_REQUIRED_CLAIMS = ["iss", "sub", "aud", "exp", "iat"];
const JWKS_META_TTL_MS = 5 * 60_000;
const JWKS_META_COOLDOWN_MS = 30_000;

/**
 * Microsoft's fixed tenant ID for personal (consumer) Microsoft accounts.
 * @see https://learn.microsoft.com/en-us/entra/identity-platform/id-token-claims-reference
 */
export const MICROSOFT_CONSUMER_TENANT_ID = "9188040d-6c67-4c5b-b112-36a304b66dad";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validates MICROSOFT_OAUTH_TENANT_ID to prevent path injection into Microsoft's authority URL.
 * Allows only "common", "organizations", "consumers", or a tenant GUID.
 */
export function isValidMicrosoftTenantId(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > 253) return false;
  if (value === "common" || value === "organizations" || value === "consumers") return true;
  return UUID_RE.test(value);
}

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
const jwksIssuerCache = new Map<string, { fetchedAt: number; issuersByKid: Map<string, string> }>();

function getRemoteJwks(jwksUrl: string) {
  let jwks = jwksCache.get(jwksUrl);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwksUrl), {
      timeoutDuration: 5000,
      cooldownDuration: 30_000,
    });
    jwksCache.set(jwksUrl, jwks);
  }
  return jwks;
}

/**
 * Fetches and caches optional per-key "issuer" metadata from Microsoft's multi-tenant JWKS.
 * When a JWK declares an issuer (for example "https://login.microsoftonline.com/{tenantid}/v2.0"),
 * we bind that key's issuer to the token's tenant ID and iss claim.
 */
async function getJwkIssuerForKid(jwksUrl: string, kid: string): Promise<string | null> {
  const now = Date.now();
  const cached = jwksIssuerCache.get(jwksUrl);
  if (cached && now - cached.fetchedAt < JWKS_META_TTL_MS && (cached.issuersByKid.has(kid) || now - cached.fetchedAt < JWKS_META_COOLDOWN_MS)) {
    return cached.issuersByKid.get(kid) ?? null;
  }
  try {
    const res = await fetch(jwksUrl, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return cached?.issuersByKid.get(kid) ?? null;
    const json = (await res.json()) as { keys?: Array<{ kid?: unknown; issuer?: unknown }> };
    const issuersByKid = new Map<string, string>();
    for (const key of json.keys ?? []) {
      if (typeof key.kid === "string" && typeof key.issuer === "string" && key.issuer.trim()) {
        issuersByKid.set(key.kid, key.issuer.trim());
      }
    }
    jwksIssuerCache.set(jwksUrl, { fetchedAt: now, issuersByKid });
    return issuersByKid.get(kid) ?? null;
  } catch {
    return cached?.issuersByKid.get(kid) ?? null;
  }
}

/** Test-only helper to clear cached JWKS between isolated test runs. */
export function __resetOidcJwksCacheForTests() {
  if (isProductionMode()) return;
  jwksCache.clear();
  jwksIssuerCache.clear();
}

function isSafeLocalTestUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
  } catch {
    return false;
  }
}

function testOverrideUrl(envName: "EDUARS_TEST_GOOGLE_ISSUER_URL" | "EDUARS_TEST_MICROSOFT_AUTHORITY_URL"): string | null {
  if (!isTestFlagAllowed("EDUARS_OIDC_TEST_MODE")) return null;
  const raw = optionalEnv(envName).trim().replace(/\/+$/, "");
  if (!raw || !isSafeLocalTestUrl(raw)) return null;
  return raw;
}

export function isOidcProviderConfigured(provider: OidcProviderId): boolean {
  if (provider === "google") {
    return Boolean(optionalEnv("GOOGLE_OAUTH_CLIENT_ID").trim() && optionalEnv("GOOGLE_OAUTH_CLIENT_SECRET").trim());
  }
  const hasCreds = Boolean(optionalEnv("MICROSOFT_OAUTH_CLIENT_ID").trim() && optionalEnv("MICROSOFT_OAUTH_CLIENT_SECRET").trim());
  if (!hasCreds) return false;
  const tenant = optionalEnv("MICROSOFT_OAUTH_TENANT_ID", "common").trim() || "common";
  return isValidMicrosoftTenantId(tenant);
}

export function enabledOidcProviders(): OidcProviderId[] {
  const list: OidcProviderId[] = [];
  if (isOidcProviderConfigured("google")) list.push("google");
  if (isOidcProviderConfigured("microsoft")) list.push("microsoft");
  return list;
}

function isTruthyClaim(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}

function isFalsyClaim(value: unknown): boolean {
  return value === false || value === 0 || value === "0" || value === "false";
}

/**
 * Microsoft Entra ID email claims are NOT proof of email ownership by default (nOAuth).
 * Only trust a positive xms_edov (Email Domain Owner Verified) claim from Microsoft.
 */
export function isMicrosoftEmailVerified(claims: JWTPayload): boolean {
  const email = typeof claims.email === "string" ? claims.email.trim() : "";
  if (!email) return false;
  if (isFalsyClaim(claims.xms_edov)) return false;
  return isTruthyClaim(claims.xms_edov);
}

function resolveMicrosoftEmail(claims: JWTPayload): string | null {
  if (typeof claims.email === "string" && claims.email.includes("@")) return claims.email.trim().toLowerCase();
  if (typeof claims.preferred_username === "string" && claims.preferred_username.includes("@")) {
    return claims.preferred_username.trim().toLowerCase();
  }
  return null;
}

/**
 * Validates that an OAuth redirect URL (callbackURL / errorCallbackURL / newUserCallbackURL)
 * cannot be used as an open redirect. Allows only safe relative paths or exact baseURL origin.
 */
export function isSafeRedirectUrl(rawUrl: string, baseUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return false;
  if (trimmed.startsWith("/")) {
    // Reject protocol-relative URLs (//evil.example) and backslash tricks (/\evil.example).
    if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return false;
    return true;
  }
  try {
    const target = new URL(trimmed);
    const base = new URL(baseUrl);
    return (target.protocol === "http:" || target.protocol === "https:") && target.origin === base.origin;
  } catch {
    return false;
  }
}

export async function verifyGoogleOidcIdToken(input: {
  idToken: string;
  clientId: string;
  expectedNonce: string;
  jwksUrl: string;
  expectedIssuers: string[];
}): Promise<JWTPayload | null> {
  if (!input.idToken || !input.expectedNonce) return null;
  try {
    const { payload } = await jwtVerify(input.idToken, getRemoteJwks(input.jwksUrl), {
      issuer: input.expectedIssuers,
      audience: input.clientId,
      algorithms: [...ID_TOKEN_ALGORITHMS],
      maxTokenAge: ID_TOKEN_MAX_AGE,
      requiredClaims: ID_TOKEN_REQUIRED_CLAIMS,
      clockTolerance: ID_TOKEN_CLOCK_TOLERANCE_SECONDS,
    });
    if (typeof payload.nonce !== "string" || payload.nonce !== input.expectedNonce) return null;
    if (typeof payload.sub !== "string" || !payload.sub.trim()) return null;
    if (Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== input.clientId) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function verifyMicrosoftOidcIdToken(input: {
  idToken: string;
  clientId: string;
  expectedNonce: string;
  jwksUrl: string;
  authority: string;
  tenant: string;
}): Promise<JWTPayload | null> {
  if (!input.idToken || !input.expectedNonce) return null;
  if (!isValidMicrosoftTenantId(input.tenant)) return null;
  try {
    const header = decodeProtectedHeader(input.idToken);
    const { payload } = await jwtVerify(input.idToken, getRemoteJwks(input.jwksUrl), {
      audience: input.clientId,
      algorithms: [...ID_TOKEN_ALGORITHMS],
      maxTokenAge: ID_TOKEN_MAX_AGE,
      requiredClaims: ID_TOKEN_REQUIRED_CLAIMS,
      clockTolerance: ID_TOKEN_CLOCK_TOLERANCE_SECONDS,
    });
    if (typeof payload.nonce !== "string" || payload.nonce !== input.expectedNonce) return null;
    if (typeof payload.sub !== "string" || !payload.sub.trim()) return null;
    const tid = typeof payload.tid === "string" ? payload.tid.trim() : "";
    const oid = typeof payload.oid === "string" ? payload.oid.trim() : "";
    if (!tid || !oid) return null;
    // Issuer MUST match the token's own tenant ID under the configured Microsoft authority.
    const expectedIss = `${input.authority}/${tid}/v2.0`;
    if (payload.iss !== expectedIss) return null;
    if (typeof header.kid === "string" && header.kid.trim()) {
      const keyIssuer = await getJwkIssuerForKid(input.jwksUrl, header.kid.trim());
      if (keyIssuer) {
        const resolvedKeyIssuer = keyIssuer.replaceAll("{tenantid}", tid);
        if (resolvedKeyIssuer !== expectedIss) return null;
      }
    }
    if (input.tenant === "organizations" && tid === MICROSOFT_CONSUMER_TENANT_ID) return null;
    if (input.tenant === "consumers" && tid !== MICROSOFT_CONSUMER_TENANT_ID) return null;
    if (
      input.tenant !== "common" &&
      input.tenant !== "organizations" &&
      input.tenant !== "consumers" &&
      tid.toLowerCase() !== input.tenant.toLowerCase()
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function createGoogleOidcProvider(): OAuthProvider | null {
  const clientId = optionalEnv("GOOGLE_OAUTH_CLIENT_ID").trim();
  const clientSecret = optionalEnv("GOOGLE_OAUTH_CLIENT_SECRET").trim();
  if (!clientId || !clientSecret) return null;

  const mockBase = testOverrideUrl("EDUARS_TEST_GOOGLE_ISSUER_URL");
  const authorizationEndpoint = mockBase ? `${mockBase}/authorize` : "https://accounts.google.com/o/oauth2/v2/auth";
  const tokenEndpoint = mockBase ? `${mockBase}/token` : "https://oauth2.googleapis.com/token";
  const jwksUrl = mockBase ? `${mockBase}/jwks` : "https://www.googleapis.com/oauth2/v3/certs";
  const expectedIssuers = mockBase ? [mockBase] : ["https://accounts.google.com", "accounts.google.com"];
  const options = { clientId, clientSecret, disableDefaultScope: true, scope: [...STRICT_OIDC_SCOPES] };

  return {
    id: "google",
    name: "Google",
    requiresIdTokenNonce: true,
    accountSubject: ({ profile }) => {
      const sub = typeof (profile as { sub?: unknown }).sub === "string" ? (profile as { sub: string }).sub.trim() : "";
      return sub;
    },
    async createAuthorizationURL({ state, codeVerifier, redirectURI, idTokenNonce, loginHint }) {
      if (!codeVerifier) throw new Error("pkce-code-verifier-required");
      if (!idTokenNonce) throw new Error("oidc-nonce-required");
      return createAuthorizationURL({
        id: "google",
        options,
        authorizationEndpoint,
        scopes: [...STRICT_OIDC_SCOPES],
        state,
        codeVerifier,
        redirectURI,
        nonce: idTokenNonce,
        prompt: "select_account",
        loginHint,
      });
    },
    async validateAuthorizationCode({ code, codeVerifier, redirectURI }) {
      if (!codeVerifier) throw new Error("pkce-code-verifier-required");
      return validateAuthorizationCode({
        code,
        codeVerifier,
        redirectURI,
        options,
        tokenEndpoint,
      });
    },
    async getUserInfo(token) {
      if (!token.idToken || !token.expectedIdTokenNonce) return null;
      const claims = await verifyGoogleOidcIdToken({
        idToken: token.idToken,
        clientId,
        expectedNonce: token.expectedIdTokenNonce,
        jwksUrl,
        expectedIssuers,
      });
      if (!claims) return null;
      const email = typeof claims.email === "string" && claims.email.includes("@") ? claims.email.trim().toLowerCase() : null;
      if (!email) return null;
      const name = typeof claims.name === "string" && claims.name.trim() ? claims.name.trim() : email;
      return {
        user: {
          email,
          name,
          emailVerified: claims.email_verified === true,
        },
        data: claims,
      };
    },
    options,
  };
}

function createMicrosoftOidcProvider(): OAuthProvider | null {
  const clientId = optionalEnv("MICROSOFT_OAUTH_CLIENT_ID").trim();
  const clientSecret = optionalEnv("MICROSOFT_OAUTH_CLIENT_SECRET").trim();
  if (!clientId || !clientSecret) return null;

  const tenant = optionalEnv("MICROSOFT_OAUTH_TENANT_ID", "common").trim() || "common";
  if (!isValidMicrosoftTenantId(tenant)) {
    console.warn("[auth] MICROSOFT_OAUTH_TENANT_ID has an invalid format; Microsoft OIDC provider disabled.");
    return null;
  }
  const mockAuthority = testOverrideUrl("EDUARS_TEST_MICROSOFT_AUTHORITY_URL");
  const authority = mockAuthority || "https://login.microsoftonline.com";
  const authorizationEndpoint = `${authority}/${tenant}/oauth2/v2.0/authorize`;
  const tokenEndpoint = `${authority}/${tenant}/oauth2/v2.0/token`;
  const jwksUrl = `${authority}/${tenant}/discovery/v2.0/keys`;
  const options = { clientId, clientSecret, disableDefaultScope: true, scope: [...STRICT_OIDC_SCOPES] };

  return {
    id: "microsoft",
    name: "Microsoft",
    requiresIdTokenNonce: true,
    accountSubject: ({ profile }) => {
      const p = profile as { tid?: unknown; oid?: unknown };
      const tid = typeof p.tid === "string" ? p.tid.trim() : "";
      const oid = typeof p.oid === "string" ? p.oid.trim() : "";
      if (!tid || !oid) return "";
      return `${tid}:${oid}`;
    },
    async createAuthorizationURL({ state, codeVerifier, redirectURI, idTokenNonce, loginHint }) {
      if (!codeVerifier) throw new Error("pkce-code-verifier-required");
      if (!idTokenNonce) throw new Error("oidc-nonce-required");
      return createAuthorizationURL({
        id: "microsoft",
        options,
        authorizationEndpoint,
        scopes: [...STRICT_OIDC_SCOPES],
        state,
        codeVerifier,
        redirectURI,
        nonce: idTokenNonce,
        prompt: "select_account",
        loginHint,
      });
    },
    async validateAuthorizationCode({ code, codeVerifier, redirectURI }) {
      if (!codeVerifier) throw new Error("pkce-code-verifier-required");
      return validateAuthorizationCode({
        code,
        codeVerifier,
        redirectURI,
        options,
        tokenEndpoint,
      });
    },
    async getUserInfo(token) {
      if (!token.idToken || !token.expectedIdTokenNonce) return null;
      const claims = await verifyMicrosoftOidcIdToken({
        idToken: token.idToken,
        clientId,
        expectedNonce: token.expectedIdTokenNonce,
        jwksUrl,
        authority,
        tenant,
      });
      if (!claims) return null;
      const email = resolveMicrosoftEmail(claims);
      if (!email) return null;
      const name = typeof claims.name === "string" && claims.name.trim() ? claims.name.trim() : email;
      return {
        user: {
          email,
          name,
          emailVerified: isMicrosoftEmailVerified(claims),
        },
        data: claims,
      };
    },
    options,
  };
}

/**
 * Registers hardened Google and Microsoft OIDC providers with Better Auth
 * only when their environment variables are configured.
 */
export function eduarsOidcPlugin(): BetterAuthPlugin {
  return {
    id: "eduars-oidc",
    init(ctx) {
      const configured = [createGoogleOidcProvider(), createMicrosoftOidcProvider()].filter(
        (p): p is OAuthProvider => p !== null,
      );
      if (configured.length === 0) return;
      const existingIds = new Set(configured.map((p) => p.id));
      const kept = ctx.socialProviders.filter((p) => !existingIds.has(p.id));
      return {
        context: {
          socialProviders: [...kept, ...configured],
        },
      };
    },
  };
}
