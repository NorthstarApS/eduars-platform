import { createFileRoute } from "@tanstack/react-router";
import { requireUser } from "../../../server/session.server";
import { remoteStateFor } from "../../../server/teacher-remote.server";

export const Route = createFileRoute("/api/remote/state")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { user, workspaceId } = await requireUser();
          return Response.json(await remoteStateFor(user.id, workspaceId));
        } catch (error) {
          const message = error instanceof Error ? error.message : "unauthenticated";
          const status = message === "unauthenticated" ? 401 : message === "forbidden" ? 403 : 500;
          return Response.json({ ok: false, error: status === 500 ? "remote-state-failed" : message }, { status });
        }
      },
    },
  },
});
