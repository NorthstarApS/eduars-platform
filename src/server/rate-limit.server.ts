import { isIP } from "node:net";
import { optionalEnv } from "./env.server";

export type RateLimitOptions = {
  max: number;
  windowMs: number;
};

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
};

export type TrustProxyMode = false | true | "cloudflare";

type BucketEntry = {
  timestamps: number[];
  /** Per entry, so a check on a short window never drops a bucket with a longer one. */
  expiresAt: number;
};

const store = new Map<string, BucketEntry>();
let lastGc = 0;

const MAX_ENTRIES = 50_000;

function gc(now: number) {
  if (now - lastGc >= 30_000 || (store.size > MAX_ENTRIES && now - lastGc >= 1000)) {
    lastGc = now;
    for (const [key, entry] of store) if (now >= entry.expiresAt) store.delete(key);
  }
  // Hard memory ceiling: drop the oldest buckets first.
  for (const key of store.keys()) {
    if (store.size <= MAX_ENTRIES) break;
    store.delete(key);
  }
}

export function resolveTrustProxyMode(): TrustProxyMode {
  const raw = optionalEnv("EDUARS_TRUST_PROXY", "").toLowerCase();
  if (raw === "cloudflare" || raw === "cf") return "cloudflare";
  if (raw === "1" || raw === "true" || raw === "yes") return true;
  return false;
}

export function clientIpFromRequest(
  request: Request,
  options?: { trustProxy?: TrustProxyMode },
): string {
  const trustProxy = options?.trustProxy ?? resolveTrustProxyMode();
  if (!trustProxy) {
    // Do not trust spoofable X-Forwarded-For / X-Real-IP headers unless explicitly behind a trusted proxy
    return "direct";
  }

  if (trustProxy === "cloudflare") {
    const cfIp = request.headers.get("cf-connecting-ip")?.trim();
    if (cfIp && isIP(cfIp)) return cfIp;
  }

  const real = request.headers.get("x-real-ip")?.trim();
  if (real && isIP(real)) return real;

  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    // Take the rightmost IP appended by the trusted proxy, never the client-spoofable leftmost entry
    const parts = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (rightmost && isIP(rightmost)) return rightmost;
  }

  return "direct";
}

export function checkRateLimit(
  bucket: string,
  key: string,
  options: RateLimitOptions,
  now = Date.now(),
): RateLimitResult {
  gc(now);
  const id = `${bucket}:${key}`;
  const cutoff = now - options.windowMs;
  let entry = store.get(id);
  if (!entry) {
    entry = { timestamps: [], expiresAt: 0 };
    store.set(id, entry);
  }
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);
  entry.expiresAt = now + options.windowMs;

  if (entry.timestamps.length >= options.max) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
    return {
      allowed: false,
      limit: options.max,
      remaining: 0,
      retryAfterSec,
    };
  }

  entry.timestamps.push(now);
  return {
    allowed: true,
    limit: options.max,
    remaining: Math.max(0, options.max - entry.timestamps.length),
    retryAfterSec: 0,
  };
}

export function rateLimitResponse(result: RateLimitResult): Response {
  return Response.json(
    { ok: false, error: "rate-limited", retryAfterSec: result.retryAfterSec },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSec),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
      },
    },
  );
}

export function __resetRateLimitForTests() {
  store.clear();
  lastGc = 0;
}
