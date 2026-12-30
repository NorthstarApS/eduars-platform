import type { AccountTexts } from "./account-texts";
import { localePath, type Locale } from "./site";

/** Removes spaces, line breaks and invisible characters that often come along when a code is pasted. */
export function cleanClaimCode(value: string): string {
  return value.replace(/[\s\u200b-\u200d\u2060\ufeff]/g, "");
}

/** Reads the code from a link like /konto/indloes/#kode=… The part after # is never sent to a server. */
export function claimCodeFromHash(hash: string): string {
  return cleanClaimCode(new URLSearchParams(hash.replace(/^#/, "")).get("kode") ?? "");
}

export const CLAIM_RETURN = "indloes";

/** Where to go after login. Only known names are accepted, so a link can never lead away from Eduars. */
export function pathAfterLogin(locale: string, name: string | null): string | null {
  return name === CLAIM_RETURN ? localePath(locale as Locale, "/konto/indloes/") : null;
}

// Ordinary login keeps the code in memory only. OIDC leaves the page, so a same-tab session copy is written only for that round trip.
const HOLD_MS = 30 * 60_000;
const SESSION_KEY = "eduars.skoleabc.claim";
let held: { code: string; until: number } | null = null;

function readSessionClaim(now = Date.now()): string {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as { code?: string; until?: number };
    if (!parsed.code || !parsed.until || parsed.until <= now) {
      sessionStorage.removeItem(SESSION_KEY);
      return "";
    }
    return parsed.code;
  } catch {
    return "";
  }
}

function writeSessionClaim(code: string, until: number) {
  try {
    if (!code) sessionStorage.removeItem(SESSION_KEY);
    else sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, until }));
  } catch {
    /* private mode can block sessionStorage */
  }
}

export function holdClaimCode(code: string, now = Date.now()) {
  held = code ? { code, until: now + HOLD_MS } : null;
}

/** Copy the in-memory code into same-tab session storage before an OIDC redirect. */
export function stashClaimForRedirect(now = Date.now()) {
  const code = held && held.until > now ? held.code : readSessionClaim(now);
  if (!code) return;
  const until = held?.until ?? now + HOLD_MS;
  held = { code, until };
  writeSessionClaim(code, until);
}

/** Gives the code once and forgets it. */
export function takeHeldClaimCode(now = Date.now()): string {
  const code = held && held.until > now ? held.code : readSessionClaim(now);
  held = null;
  writeSessionClaim("", 0);
  return code;
}

export type ClaimOutcome =
  | { kind: "claimed" | "already"; packTitle: string; items: string[] }
  | { kind: "invalid" | "limited" | "signed-out" | "import-failed" | "failed" };

/** Translates the answer from POST /api/skoleabc/claim. Anything unexpected counts as a failure. */
export function claimOutcome(status: number, body: unknown): ClaimOutcome {
  const data = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (status === 200 && data.ok === true) {
    const titles = [data.lessonTitles, data.quizTitles].flatMap((list) => (Array.isArray(list) ? list.map(String) : []));
    return { kind: data.alreadyClaimed === true ? "already" : "claimed", packTitle: String(data.packTitle ?? "SkoleABC"), items: titles };
  }
  if (status === 401) return { kind: "signed-out" };
  if (status === 429) return { kind: "limited" };
  if (data.error === "invalid-claim") return { kind: "invalid" };
  if (data.error === "import-failed") return { kind: "import-failed" };
  return { kind: "failed" };
}

export function claimErrorText(kind: ClaimOutcome["kind"], t: AccountTexts): string {
  switch (kind) {
    case "invalid":
      return t.claimInvalid;
    case "limited":
      return t.claimLimited;
    case "signed-out":
      return t.claimExpired;
    case "import-failed":
      return t.claimImportFailed;
    default:
      return t.claimFailed;
  }
}
