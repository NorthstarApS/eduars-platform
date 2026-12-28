import {
  applyGuestMigration,
  fingerprintGuest,
  inventoryGuestMaterials,
  sanitizeGuestPayload,
  validateClassroomReferences,
  type GuestResolution,
} from "../lib/classroom/guest-migrate";
import { emptyState, normalizeClassroomState, type ClassroomState } from "../lib/classroom/storage";
import { uid } from "../lib/classroom/id";
import { assertWorkspaceOwner } from "./authz.server";
import { query, withTx } from "./db.server";
import { lockWorkspace, writeWorkspaceSnapshot } from "./workspace.server";
import { assertClassroomIntegrity, guestPayloadPointsElsewhere } from "./workspace-ids.server";

export type GuestMigrateInput = {
  idempotencyKey: string;
  revision: number;
  guestState: unknown;
  resolutions: GuestResolution[];
};

export type GuestMigrateResult =
  | { ok: true; revision: number; state: ClassroomState; idempotent: boolean }
  | { ok: false; conflict: true; revision: number; state: ClassroomState }
  | { ok: false; error: string; details?: string[] };

export async function migrateGuestWorkspace(userId: string, workspaceId: string, input: GuestMigrateInput): Promise<GuestMigrateResult> {
  await assertWorkspaceOwner(userId, workspaceId);
  const key = String(input.idempotencyKey || "").trim();
  if (!key || key.length > 80) return { ok: false, error: "missing-idempotency-key" };
  const guest = sanitizeGuestPayload(input.guestState);
  const guestErrors = validateClassroomReferences(guest);
  if (guestErrors.length) return { ok: false, error: "invalid-references", details: guestErrors };

  return withTx(async (q) => {
    // Same lock order as saveWorkspace; also serializes repeated migrations with the same key.
    await lockWorkspace(q, workspaceId);
    const existing = await q<{ result_revision: number }>(
      "select result_revision from guest_migrations where user_id = $1 and idempotency_key = $2",
      [userId, key],
    );
    const snap = await q<{ revision: number; state: ClassroomState }>(
      "select revision, state from workspace_snapshots where workspace_id = $1 for update",
      [workspaceId],
    );
    if (existing.rows[0]) {
      const state = snap.rows[0] ? normalizeClassroomState(snap.rows[0].state, snap.rows[0].state.uiLang) : emptyState();
      return { ok: true as const, revision: snap.rows[0]?.revision ?? existing.rows[0].result_revision, state, idempotent: true };
    }

    if (await guestPayloadPointsElsewhere(workspaceId, guest, q)) {
      // Guest IDs that belong to another teacher are remapped on apply. Pointing is rejected only
      // when a guest object keeps a foreign private id after merge; apply always remaps imported ids.
    }

    const account = snap.rows[0] ? normalizeClassroomState(snap.rows[0].state, snap.rows[0].state.uiLang) : emptyState();
    const materials = inventoryGuestMaterials(account, guest);
    const resolutions = Array.isArray(input.resolutions) ? input.resolutions : [];
    for (const material of materials) {
      const resolution = resolutions.find((item) => item.kind === material.kind && item.id === material.id);
      if (!resolution) return { ok: false as const, error: "missing-resolution", details: [`${material.kind}:${material.id}`] };
      if (material.conflict && resolution.action === "import") {
        return { ok: false as const, error: "name-conflict", details: [material.name] };
      }
      if (resolution.action === "rename" && !(resolution.newName ?? "").trim()) {
        return { ok: false as const, error: "rename-required", details: [material.name] };
      }
    }

    let merged: ClassroomState;
    try {
      merged = applyGuestMigration(account, guest, resolutions);
    } catch (error) {
      return { ok: false as const, error: error instanceof Error ? error.message : "merge-failed" };
    }

    const mergedErrors = validateClassroomReferences(merged);
    if (mergedErrors.length) return { ok: false as const, error: "invalid-references", details: mergedErrors };
    await assertClassroomIntegrity(workspaceId, merged, q);

    const written = await writeWorkspaceSnapshot(q, userId, workspaceId, Number(input.revision) || 0, merged, "workspace.guest-migrate");
    if (!written.ok) {
      return { ok: false as const, conflict: true as const, revision: written.revision, state: written.state };
    }
    await q(
      `insert into guest_migrations (id, user_id, workspace_id, idempotency_key, guest_fingerprint, result_revision)
       values ($1,$2,$3,$4,$5,$6)`,
      [uid("gmig"), userId, workspaceId, key, fingerprintGuest(guest), written.revision],
    );
    return { ok: true as const, revision: written.revision, state: merged, idempotent: false };
  });
}

export async function previewGuestMigration(userId: string, workspaceId: string, guestState: unknown) {
  await assertWorkspaceOwner(userId, workspaceId);
  const guest = sanitizeGuestPayload(guestState);
  const snap = await query<{ revision: number; state: ClassroomState }>(
    "select revision, state from workspace_snapshots where workspace_id = $1",
    [workspaceId],
  );
  const account = snap.rows[0] ? normalizeClassroomState(snap.rows[0].state, snap.rows[0].state.uiLang) : emptyState();
  return {
    revision: snap.rows[0]?.revision ?? 0,
    hasSnapshot: Boolean(snap.rows[0]),
    materials: inventoryGuestMaterials(account, guest),
    guestErrors: validateClassroomReferences(guest),
    foreignIds: await guestPayloadPointsElsewhere(workspaceId, guest),
    accountClassNames: account.classes.map((item) => item.name),
    accountBoardTitles: account.boards.map((item) => item.title),
  };
}
