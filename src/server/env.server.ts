import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadFile(path: string) {
  if (!existsSync(path)) return;
  const raw = readFileSync(path, "utf8");
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq);
    const value = trimmed.slice(eq + 1);
    if (!process.env[key]) process.env[key] = value;
  }
}

loadFile(resolve(process.cwd(), ".data/dev.env"));
if (!process.env.DATABASE_URL && process.env.EDUARS_NO_STAGING_ENV !== "1") {
  loadFile("/etc/eduars-staging/app.env");
}

export function isProductionMode(): boolean {
  return process.env.NODE_ENV === "production" || process.env.EDUARS_ENV === "production";
}

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`missing-env:${name}`);
  return value;
}

export function optionalEnv(name: string, fallback = ""): string {
  return process.env[name] || fallback;
}

const WEAK_SECRET_PATTERNS = [
  /^skift_til_/i,
  /^dev[-_]?secret/i,
  /^changeme/i,
  /^placeholder/i,
  /^replace[-_]?me/i,
  /^default[-_]?secret/i,
];

export function validateAuthSecret(rawValue?: string): string {
  const value = (rawValue ?? process.env.BETTER_AUTH_SECRET ?? "").trim();
  if (!value) throw new Error("missing-env:BETTER_AUTH_SECRET");
  if (value.length < 32) throw new Error("weak-env:BETTER_AUTH_SECRET:min-length-32");
  for (const pattern of WEAK_SECRET_PATTERNS) {
    if (pattern.test(value)) throw new Error("weak-env:BETTER_AUTH_SECRET:placeholder");
  }
  return value;
}

export function isTestFlagAllowed(
  envVar: "EDUARS_MAIL_PREVIEW" | "EDUARS_ALLOW_TEST_GRANTS" | "EDUARS_OIDC_TEST_MODE",
): boolean {
  if (isProductionMode()) return false;
  return optionalEnv(envVar) === "1";
}
