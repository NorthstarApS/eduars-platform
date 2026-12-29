import { checkRateLimit, clientIpFromRequest, type RateLimitResult } from "./rate-limit.server";

/**
 * One set of limits for the REST routes and the server functions the pages use, in the same buckets, so switching
 * between them gives no extra attempts. A classroom behind a school NAT must be able to join, and many classes may
 * share that IP. Only unknown codes are held low, and hitting that limit never blocks a valid code.
 */
const MIN = 60_000;
const JOIN_ROOM = { max: 120, windowMs: MIN };
const JOIN_IP = { max: 2500, windowMs: MIN };
const EVENT_ROOM = { max: 3000, windowMs: MIN };
const EVENT_IP = { max: 8000, windowMs: MIN };
const MISSING = { join: { max: 20, windowMs: MIN }, event: { max: 20, windowMs: MIN }, poll: { max: 30, windowMs: MIN } };

function firstBlocked(checks: Array<() => RateLimitResult>): RateLimitResult | null {
  for (const check of checks) {
    const result = check();
    if (!result.allowed) return result;
  }
  return null;
}

export function joinLimit(ip: string, code: string) {
  return firstBlocked([
    () => checkRateLimit("live.join.room", `${ip}:${code || "_"}`, JOIN_ROOM),
    () => checkRateLimit("live.join", ip, JOIN_IP),
  ]);
}

export function eventLimit(ip: string, code: string) {
  return firstBlocked([
    () => checkRateLimit("live.event.room", `${ip}:${code || "_"}`, EVENT_ROOM),
    () => checkRateLimit("live.event", ip, EVENT_IP),
  ]);
}

/** Call only when the room was not found. Slows down guessing of codes. */
export function missingLimit(kind: keyof typeof MISSING, ip: string) {
  return firstBlocked([() => checkRateLimit(`live.${kind}.missing`, ip, MISSING[kind])]);
}

/** For server functions, where the request is not an argument. */
export async function currentClientIp(): Promise<string> {
  const { getRequest } = await import("@tanstack/react-start/server");
  return clientIpFromRequest(getRequest());
}
