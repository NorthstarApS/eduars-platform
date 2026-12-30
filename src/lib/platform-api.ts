import { createServerFn } from "@tanstack/react-start";
import type { ClassroomState } from "./classroom/storage";
import type { OidcProviderId } from "../server/oidc.server";

export type LinkedAccountInfo = {
  id: string;
  providerId: string;
  createdAt: string;
};

export const getPlatformSession = createServerFn({ method: "GET" }).handler(async () => {
  const { currentSession } = await import("../server/session.server");
  const { entitlementsFor } = await import("../server/entitlements.server");
  const { rolesFor, ensurePersonalWorkspace } = await import("../server/authz.server");
  const { enabledOidcProviders } = await import("../server/oidc.server");
  const { query } = await import("../server/db.server");
  const enabledProviders: OidcProviderId[] = enabledOidcProviders();
  const session = await currentSession();
  if (!session?.user) {
    return {
      user: null,
      workspaceId: null,
      roles: ["guest"] as string[],
      entitlements: await entitlementsFor(null),
      enabledProviders,
      linkedAccounts: [] as LinkedAccountInfo[],
    };
  }
  const workspaceId = await ensurePersonalWorkspace(session.user.id, session.user.name || "Lærer");
  const accountsRes = await query<{ id: string; providerId: string; createdAt: Date | string }>(
    `select id, "providerId", "createdAt" from account where "userId" = $1 order by "createdAt" asc`,
    [session.user.id],
  );
  const linkedAccounts: LinkedAccountInfo[] = accountsRes.rows.map((row) => ({
    id: row.id,
    providerId: row.providerId,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  }));
  return {
    user: { id: session.user.id, email: session.user.email, name: session.user.name, emailVerified: session.user.emailVerified },
    workspaceId,
    roles: await rolesFor(session.user.id),
    entitlements: await entitlementsFor(session.user.id),
    enabledProviders,
    linkedAccounts,
  };
});

export const loadTeacherWorkspace = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser } = await import("../server/session.server");
  const { loadWorkspace } = await import("../server/workspace.server");
  const { user, workspaceId } = await requireUser();
  const loaded = await loadWorkspace(user.id, workspaceId);
  return {
    workspaceId: loaded.workspaceId,
    revision: loaded.revision,
    hasSnapshot: loaded.hasSnapshot,
    stateJson: JSON.stringify(loaded.state),
  };
});

export const saveTeacherWorkspace = createServerFn({ method: "POST", strict: false })
  .validator((d: { ownerId?: string; revision: number; stateJson: string }) => d)
  .handler(async ({ data }) => {
    const { requireUser } = await import("../server/session.server");
    const { saveWorkspace } = await import("../server/workspace.server");
    const { user, workspaceId } = await requireUser();
    // A tab left open by one teacher must never save into the account of the next.
    if (data.ownerId && data.ownerId !== user.id) {
      return {
        ok: false as const,
        error: "other-user" as const,
        message: "En anden er logget ind i denne browser. Dine seneste ændringer er gemt her og venter, til du logger ind igen.",
      };
    }
    const state = JSON.parse(String(data.stateJson)) as ClassroomState;
    const { InvalidWorkspacePayloadError } = await import("./classroom/workspace-payload");
    let saved: Awaited<ReturnType<typeof saveWorkspace>>;
    try {
      saved = await saveWorkspace(user.id, workspaceId, Number(data.revision) || 0, state);
    } catch (error) {
      if (error instanceof InvalidWorkspacePayloadError) {
        return {
          ok: false as const,
          error: "invalid-workspace-payload" as const,
          message: "Ugyldige data blev afvist. Tidligere gemte data er bevaret.",
        };
      }
      if (error instanceof Error && error.message === "class-limit") {
        return {
          ok: false as const,
          error: "class-limit" as const,
          message: "Klasseloftet er nået. Tidligere gemte data er bevaret.",
        };
      }
      throw error;
    }
    if (!saved.ok) {
      return { ok: false as const, conflict: true as const, revision: saved.revision, stateJson: JSON.stringify(saved.state) };
    }
    return { ok: true as const, revision: saved.revision };
  });

export const migrateGuestToAccount = createServerFn({ method: "POST", strict: false })
  .validator((d: { idempotencyKey: string; revision: number; guestJson: string; resolutionsJson: string }) => d)
  .handler(async ({ data }) => {
    const { requireUser } = await import("../server/session.server");
    const { migrateGuestWorkspace } = await import("../server/guest-migrate.server");
    const { user, workspaceId } = await requireUser();
    const result = await migrateGuestWorkspace(user.id, workspaceId, {
      idempotencyKey: String(data.idempotencyKey),
      revision: Number(data.revision) || 0,
      guestState: JSON.parse(String(data.guestJson)),
      resolutions: JSON.parse(String(data.resolutionsJson)),
    });
    if (!result.ok && "conflict" in result) {
      return { ok: false as const, conflict: true as const, revision: result.revision, stateJson: JSON.stringify(result.state) };
    }
    if (!result.ok && "error" in result) {
      return { ok: false as const, error: result.error, details: result.details ?? [] };
    }
    if (!result.ok) {
      return { ok: false as const, error: "guest-migrate-failed", details: [] as string[] };
    }
    return { ok: true as const, revision: result.revision, idempotent: result.idempotent, stateJson: JSON.stringify(result.state) };
  });

export const exportTeacherData = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser } = await import("../server/session.server");
  const { exportUserData } = await import("../server/workspace.server");
  const { user } = await requireUser();
  return JSON.parse(JSON.stringify(await exportUserData(user.id)));
});

export const resumeTeaching = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser } = await import("../server/session.server");
  const { query } = await import("../server/db.server");
  const { workspaceId } = await requireUser();
  const run = await query(
    `select id, lesson_id, class_id, status, step_index, timer, started_at, updated_at
     from teaching_runs where workspace_id = $1 and status in ('prepared','live','paused')
     order by updated_at desc limit 1`,
    [workspaceId],
  );
  return run.rows[0] ?? null;
});

export const saveTeachingRun = createServerFn({ method: "POST", strict: false })
  .validator((d: { lessonId: string | null; classId: string | null; status: string; stepIndex: number; timer: Record<string, unknown> }) => d)
  .handler(async ({ data }) => {
    const { requireUser } = await import("../server/session.server");
    const { query } = await import("../server/db.server");
    const { uid } = await import("./classroom/id");
    const { workspaceId } = await requireUser();
    const existing = await query<{ id: string }>(
      `select id from teaching_runs where workspace_id = $1 and status in ('prepared','live','paused') order by updated_at desc limit 1`,
      [workspaceId],
    );
    const id = existing.rows[0]?.id ?? uid("run");
    if (existing.rows[0]) {
      await query(
        `update teaching_runs set lesson_id=$2, class_id=$3, status=$4, step_index=$5, timer=$6, updated_at=now() where id=$1`,
        [id, data.lessonId, data.classId, data.status, data.stepIndex, data.timer],
      );
    } else {
      await query(
        `insert into teaching_runs (id, workspace_id, lesson_id, class_id, status, step_index, timer, started_at)
         values ($1,$2,$3,$4,$5,$6,$7,now())`,
        [id, workspaceId, data.lessonId, data.classId, data.status, data.stepIndex, data.timer],
      );
    }
    return { id };
  });
