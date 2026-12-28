import { createHash } from "node:crypto";
import { APIError } from "better-auth/api";
import { isProductionMode } from "./env.server";
import { checkRateLimit, clientIpFromRequest, resolveTrustProxyMode } from "./rate-limit.server";

/**
 * The only header Better Auth reads a client IP from. We remove any value sent by the client
 * and set it ourselves, so Better Auth follows the same trust rules as rate-limit.server.ts.
 */
export const CLIENT_IP_HEADER = "x-eduars-client-ip";

/** Returns null when no trusted proxy has told us who the client is. */
export function trustedClientIp(request: Request): string | null {
  const ip = clientIpFromRequest(request);
  return ip === "direct" ? null : ip;
}

export function withTrustedClientIp(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete(CLIENT_IP_HEADER);
  const ip = trustedClientIp(request);
  if (ip) headers.set(CLIENT_IP_HEADER, ip);
  // Built from its parts: the server runtime passes a request object that `new Request(request)` rejects.
  const init: RequestInit & { duplex?: "half" } = { method: request.method, headers, signal: request.signal };
  if (request.body) Object.assign(init, { body: request.body, duplex: "half" });
  return new Request(request.url, init);
}

/**
 * Without a trusted IP every client would share one bucket, and one client could lock out
 * everybody. Per-client rules therefore only apply when the client is known; the per-account
 * limits below always apply.
 */
export function perKnownClient<T extends { window: number; max: number }>(rule?: T) {
  return (request: Request, current: { window: number; max: number }) =>
    request.headers.has(CLIENT_IP_HEADER) ? (rule ?? current) : (false as const);
}

const ACCOUNT_RULES: Record<string, { max: number; windowMs: number }> = {
  "/sign-in/email": { max: 10, windowMs: 5 * 60_000 },
  "/sign-up/email": { max: 5, windowMs: 15 * 60_000 },
  "/sign-in/magic-link": { max: 5, windowMs: 15 * 60_000 },
  "/request-password-reset": { max: 5, windowMs: 15 * 60_000 },
  "/send-verification-email": { max: 5, windowMs: 15 * 60_000 },
};
const PASSWORD_CHECK_RULE = { max: 10, windowMs: 15 * 60_000 };
const PASSWORD_CHECK_PATHS = new Set(["/change-password", "/delete-user", "/verify-password"]);

function enforce(bucket: string, subject: string, rule: { max: number; windowMs: number }) {
  // Hashed so the in-memory store holds no addresses.
  const result = checkRateLimit(bucket, createHash("sha256").update(subject).digest("base64url"), rule);
  if (result.allowed) return;
  throw new APIError(
    "TOO_MANY_REQUESTS",
    { code: "RATE_LIMITED", message: "Too many attempts. Please try again later.", retryAfterSec: result.retryAfterSec },
    { "Retry-After": String(result.retryAfterSec) },
  );
}

/** Same answer whether or not the account exists. Runs on Better Auth's parsed body, so encoding cannot bypass it. */
export function enforceAccountLimit(path: string, body: unknown) {
  const rule = ACCOUNT_RULES[path];
  const email = (body as { email?: unknown } | null | undefined)?.email;
  if (rule && typeof email === "string") enforce(`account:${path}`, email.trim().toLowerCase(), rule);
}

/** Stops a stolen session from being used to guess the password. */
export function isPasswordCheckPath(path: string) {
  return PASSWORD_CHECK_PATHS.has(path);
}
export function enforcePasswordCheckLimit(userId: string) {
  enforce("password-check", userId, PASSWORD_CHECK_RULE);
}

export function warnIfNoTrustedProxy() {
  if (isProductionMode() && resolveTrustProxyMode() === false) {
    console.warn("[auth] EDUARS_TRUST_PROXY is off: only per-account limits apply. Set it when a trusted proxy is in front.");
  }
}
