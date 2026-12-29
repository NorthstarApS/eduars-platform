import { createAuthorizationURL, validateAuthorizationCode, type OAuthProvider } from "@better-auth/core/oauth2";
import type { BetterAuthPlugin } from "better-auth";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { isProductionMode, isTestFlagAllowed, optionalEnv } from "./env.server";

export type OidcProviderId = "google" | "microsoft";

const STRICT_OIDC_SCOPES = ["openid", "email", "profile"] as const;
const ID_TOKEN_ALGORITHMS = ["RS256"] as const;
const ID_TOKEN_MAX_AGE = "1h";
const ID_TOKEN_CLOCK_TOLERANCE_SECONDS = 30;
const ID_TOKEN_REQUIRED_CLAIMS = ["iss", "sub", "aud", "exp", "iat"];

/**
 * Microsoft's fixed tenant ID for personal (consumer) Microsoft accounts.
 * @see https://learn.microsoft.com/en-us/entra/identity-platform/id-token-claims-reference
 */
export const MICROSOFT_CONSUMER_TENANT_ID = "9188040d-6c67-4c5b-b112-36a304b66dad";

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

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

/** Test-only helper to clear cached JWKS between isolated test runs. */
export function __resetOidcJwksCacheForTests() {
  if (isProductionMode()) return;
  jwksCache.clear();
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
  return Boolean(optionalEnv("MICROSOFT_OAUTH_CLIENT_ID").trim() && optionalEnv("MICROSOFT_OAUTH_CLIENT_SECRET").trim());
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
 * Only treat a Microsoft email claim as verified when the token carries a positive
 * xms_edov (Email Domain Owner Verified) signal, or an explicit verified email claim
 * without a negative xms_edov.
 */
export function isMicrosoftEmailVerified(claims: JWTPayload): boolean {
  const email = typeof claims.email === "string" ? claims.email.trim() : "";
  if (!email) return false;
  if (isFalsyClaim(claims.xms_edov)) return false;
  if (isTruthyClaim(claims.xms_edov)) return true;
  if (claims.email_verified === true) return true;
  const verifiedPrimary = Array.isArray(claims.verified_primary_email) ? claims.verified_primary_email : [];
  if (verifiedPrimary.some((v) => typeof v === "string" && v.toLowerCase() === email.toLowerCase())) return true;
  return false;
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
  try {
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
      const picture = typeof claims.picture === "string" ? claims.picture : undefined;
      return {
        user: {
          email,
          name,
          image: picture,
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
      const tid = String(claims.tid).trim();
      const oid = String(claims.oid).trim();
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
