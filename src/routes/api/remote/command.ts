import { createFileRoute } from "@tanstack/react-router";
import { requireUser } from "../../../server/session.server";
import { applyRemoteCommandFor, InvalidRemoteCommandError } from "../../../server/teacher-remote.server";
import { InvalidWorkspacePayloadError } from "../../../lib/classroom/workspace-payload";

export const Route = createFileRoute("/api/remote/command")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        try {
          const { user, workspaceId } = await requireUser();
          const body = await request.json().catch(() => null);
          const result = await applyRemoteCommandFor(user.id, workspaceId, body);
          return Response.json(result, { status: result.ok ? 200 : 409 });
        } catch (error) {
          if (error instanceof InvalidRemoteCommandError) {
            return Response.json({ ok: false, error: "invalid-remote-command", code: error.code }, { status: 400 });
          }
          if (error instanceof InvalidWorkspacePayloadError) {
            return Response.json({ ok: false, error: "invalid-workspace-payload", issues: error.issues }, { status: 400 });
          }
          const message = error instanceof Error ? error.message : "unauthenticated";
          const status =
            message === "unauthenticated" ? 401 : message === "forbidden" || message === "foreign-reference" ? 403 : 500;
          return Response.json({ ok: false, error: status === 500 ? "remote-command-failed" : message }, { status });
        }
      },
    },
  },
});
