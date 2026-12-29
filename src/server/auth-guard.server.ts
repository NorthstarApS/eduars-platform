import { createHash } from "node:crypto";
import { isIPv6 } from "node:net";
import { APIError } from "better-auth/api";
import { isProductionMode } from "./env.server";
import { checkRateLimit, clientIpFromRequest, resolveTrustProxyMode } from "./rate-limit.server";

/**
 * The only header Better Auth reads a client IP from, for the session list. We remove any value sent by the client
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

type Rule = { max: number; windowMs: number };
const MIN = 60_000;

/**
 * Three keys, because one is never enough:
 *   IP + account   strict. Stops guessing without locking the owner out from another network.
 *   account        across all IPs. Stops guessing spread over many addresses.
 *   IP             high. A whole school often shares one address, so this only stops floods.
 * Without a trusted IP only the account key exists, and it uses the strict limit. There is no shared
 * bucket for unknown clients, because one client could then lock out everybody.
 */
const ACCOUNT_RULES: Record<string, { perClient: Rule; total: Rule }> = {
  "/sign-in/email": { perClient: { max: 10, windowMs: 5 * MIN }, total: { max: 50, windowMs: 5 * MIN } },
  "/sign-up/email": { perClient: { max: 5, windowMs: 15 * MIN }, total: { max: 15, windowMs: 15 * MIN } },
  "/sign-in/magic-link": { perClient: { max: 5, windowMs: 15 * MIN }, total: { max: 15, windowMs: 15 * MIN } },
  "/request-password-reset": { perClient: { max: 5, windowMs: 15 * MIN }, total: { max: 15, windowMs: 15 * MIN } },
  "/send-verification-email": { perClient: { max: 5, windowMs: 15 * MIN }, total: { max: 15, windowMs: 15 * MIN } },
};
const IP_RULES: Record<string, Rule> = {
  "/sign-in/email": { max: 120, windowMs: MIN },
  "/sign-up/email": { max: 60, windowMs: MIN },
  "/sign-in/magic-link": { max: 60, windowMs: MIN },
  "/request-password-reset": { max: 60, windowMs: MIN },
  "/reset-password": { max: 60, windowMs: MIN },
  "/send-verification-email": { max: 60, windowMs: MIN },
  "/sign-in/social": { max: 60, windowMs: MIN },
  "/link-social": { max: 30, windowMs: MIN },
  "/unlink-account": { max: 30, windowMs: MIN },
  "/callback/google": { max: 120, windowMs: MIN },
  "/callback/microsoft": { max: 120, windowMs: MIN },
};
/** All POST calls to auth from one IP. */
export const IP_TOTAL_RULE: Rule = { max: 300, windowMs: MIN };
const RESET_TOKEN_RULE: Rule = { max: 10, windowMs: 15 * MIN };
const PASSWORD_CHECK_RULE: Rule = { max: 10, windowMs: 15 * MIN };
const PASSWORD_CHECK_PATHS = new Set(["/change-password", "/delete-user", "/verify-password"]);

/** One IPv6 customer controls a whole /64, so the network part is the client. */
export function ipKey(ip: string): string {
  if (!isIPv6(ip)) return ip;
  const canonical = new URL(`http://[${ip.split("%")[0]}]`).hostname.slice(1, -1);
  const [head, tail = ""] = canonical.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = canonical.includes("::") ? [...left, ...Array(8 - left.length - right.length).fill("0"), ...right] : left;
  return `${groups.slice(0, 4).join(":")}::/64`;
}

function enforce(bucket: string, subject: string, rule: Rule) {
  // Hashed so the in-memory store holds no addresses.
  const result = checkRateLimit(bucket, createHash("sha256").update(subject).digest("base64url"), rule);
  if (result.allowed) return;
  throw new APIError(
    "TOO_MANY_REQUESTS",
    { code: "RATE_LIMITED", message: "Too many attempts. Please try again later.", retryAfterSec: result.retryAfterSec },
    { "Retry-After": String(result.retryAfterSec) },
  );
}

/**
 * Same answer whether or not the account exists. Runs on Better Auth's parsed path and body, so
 * neither the encoding nor the spelling of the URL can bypass it.
 */
export function enforceAuthLimits(path: string, body: unknown, ip: string | null, query?: unknown) {
  const client = ip ? ipKey(ip) : null;
  if (path === "/reset-password") {
    // Better Auth accepts the token in the body or, as a fallback, in the query string.
    const bodyToken = (body as { token?: unknown } | null | undefined)?.token;
    const queryToken = (query as { token?: unknown } | null | undefined)?.token;
    const token =
      typeof bodyToken === "string" && bodyToken ? bodyToken : typeof queryToken === "string" && queryToken ? queryToken : "";
    // Per token, so teachers behind one school IP do not block each other. enforce() stores only a hash.
    enforce("reset-token:/reset-password", token, RESET_TOKEN_RULE);
    if (client) enforce(`ip:${path}`, client, IP_RULES[path]);
    return;
  }
  if (client && IP_RULES[path]) enforce(`ip:${path}`, client, IP_RULES[path]);
  const rules = ACCOUNT_RULES[path];
  const email = (body as { email?: unknown } | null | undefined)?.email;
  if (!rules || typeof email !== "string") return;
  const account = email.trim().toLowerCase();
  // Strict first: attempts it stops do not use up the total for the owner.
  enforce(`account:${path}`, client ? `${client}|${account}` : account, rules.perClient);
  if (client) enforce(`account-total:${path}`, account, rules.total);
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
