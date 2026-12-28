import { createFileRoute } from "@tanstack/react-router";
import { requireUser } from "../../server/session.server";
import { migrateGuestWorkspace, previewGuestMigration } from "../../server/guest-migrate.server";
import type { GuestResolution } from "../../lib/classroom/guest-migrate";

export const Route = createFileRoute("/api/guest-migrate")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        try {
          const { user, workspaceId } = await requireUser();
          const body = (await request.json()) as {
            preview?: boolean;
            idempotencyKey?: string;
            revision?: number;
            guestState?: unknown;
            resolutions?: GuestResolution[];
          };
          if (body.preview) {
            const preview = await previewGuestMigration(user.id, workspaceId, body.guestState);
            return Response.json({ ok: true, ...preview });
          }
          const result = await migrateGuestWorkspace(user.id, workspaceId, {
            idempotencyKey: String(body.idempotencyKey ?? ""),
            revision: Number(body.revision) || 0,
            guestState: body.guestState,
            resolutions: Array.isArray(body.resolutions) ? body.resolutions : [],
          });
          if (!result.ok && "conflict" in result) {
            return Response.json(result, { status: 409 });
          }
          if (!result.ok && "error" in result) {
            const status = result.error === "foreign-reference" ? 403 : 400;
            return Response.json(result, { status });
          }
          if (!result.ok) {
            return Response.json({ ok: false, error: "guest-migrate-failed" }, { status: 500 });
          }
          return Response.json({
            ok: true,
            revision: result.revision,
            idempotent: result.idempotent,
            stateJson: JSON.stringify(result.state),
            classNames: result.state.classes.map((item) => item.name),
            boardTitles: result.state.boards.map((item) => item.title),
            lessonTitles: result.state.lessons.map((item) => item.title),
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "unauthenticated";
          const status =
            message === "unauthenticated" ? 401 : message === "forbidden" || message === "foreign-reference" ? 403 : message === "invalid-references" ? 400 : 500;
          return Response.json({ ok: false, error: status === 500 ? "guest-migrate-failed" : message }, { status });
        }
      },
    },
  },
});
