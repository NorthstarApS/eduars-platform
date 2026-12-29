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

// Only in memory: survives the way to the login page and back, but not a reload or a closed tab.
const HOLD_MS = 30 * 60_000;
let held: { code: string; until: number } | null = null;

export function holdClaimCode(code: string, now = Date.now()) {
  held = code ? { code, until: now + HOLD_MS } : null;
}

/** Gives the code once and forgets it. */
export function takeHeldClaimCode(now = Date.now()): string {
  const code = held && held.until > now ? held.code : "";
  held = null;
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
