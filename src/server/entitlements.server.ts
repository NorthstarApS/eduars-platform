import { query } from "./db.server";

export type Capability =
  | "classroom.tools"
  | "classes.create"
  | "live.sessions"
  | "storage.bytes"
  | "history.days"
  | "product.skoleabc";

export type EntitlementSnapshot = {
  sources: string[];
  capabilities: Record<Capability, number | boolean>;
  expiredKeepsData: true;
};

const FREE: Record<Capability, number | boolean> = {
  "classroom.tools": true,
  "classes.create": 20,
  "live.sessions": 4,
  "storage.bytes": 250_000_000,
  "history.days": 365,
  "product.skoleabc": false,
};

const SOURCE_CAPS: Record<string, Partial<Record<Capability, number | boolean>>> = {
  free: FREE,
  plus: { "classes.create": 40, "live.sessions": 8, "storage.bytes": 2_000_000_000, "history.days": 730 },
  school: { "classes.create": 80, "live.sessions": 16, "storage.bytes": 8_000_000_000 },
  institution: { "classes.create": 200, "live.sessions": 40, "storage.bytes": 20_000_000_000 },
  skoleabc_access: { "product.skoleabc": true },
  campaign: { "live.sessions": 8 },
  manual: { "product.skoleabc": true },
};

export async function entitlementsFor(userId: string | null): Promise<EntitlementSnapshot> {
  const capabilities = { ...FREE };
  const sources = ["free"];
  if (!userId) {
    return { sources, capabilities, expiredKeepsData: true };
  }
  const res = await query<{ source: string; status: string; ends_at: Date | null }>(
    `select source, status, ends_at from entitlements
     where subject_type = 'user' and subject_id = $1`,
    [userId],
  );
  const now = Date.now();
  for (const row of res.rows) {
    const expired = row.status !== "active" || (row.ends_at && row.ends_at.getTime() < now);
    if (expired) continue;
    sources.push(row.source);
    const extra = SOURCE_CAPS[row.source] ?? {};
    for (const [key, value] of Object.entries(extra) as [Capability, number | boolean][]) {
      const current = capabilities[key];
      if (typeof value === "boolean") capabilities[key] = Boolean(current) || value;
      else capabilities[key] = Math.max(Number(current) || 0, value);
    }
  }
  return { sources: [...new Set(sources)], capabilities, expiredKeepsData: true };
}

export async function can(userId: string | null, capability: Capability): Promise<boolean> {
  const snap = await entitlementsFor(userId);
  const value = snap.capabilities[capability];
  return typeof value === "boolean" ? value : value > 0;
}
