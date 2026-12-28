import { createFileRoute } from "@tanstack/react-router";
import { asKind, asPayload, openHttpRoom } from "../../../server/live-http.server";

export const Route = createFileRoute("/api/live/open")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        try {
          const body = (await request.json()) as { kind?: string; payload?: Record<string, unknown> };
          let ownerUserId: string | null = null;
          try {
            const { currentSession } = await import("../../../server/session.server");
            const session = await currentSession();
            ownerUserId = session?.user?.id ?? null;
          } catch {
            ownerUserId = null;
          }
          const opened = await openHttpRoom(asKind(body.kind), asPayload(body.payload), ownerUserId);
          return Response.json(opened);
        } catch {
          return Response.json({ ok: false, error: "bad-request" }, { status: 400 });
        }
      },
    },
  },
});
