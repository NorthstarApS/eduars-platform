import { createFileRoute } from "@tanstack/react-router";
import { asKind, asPayload, openHttpRoom } from "../../../server/live-http.server";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/live/open")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        // A school behind one IP may open many rooms at the start of lessons.
        const rl = checkRateLimit("live.open", clientIpFromRequest(request), { max: 120, windowMs: 60_000 });
        if (!rl.allowed) return rateLimitResponse(rl);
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
        } catch (error) {
          if (error instanceof Error && error.message === "session-limit") {
            return Response.json(
              {
                ok: false,
                error: "session-limit",
                message: "Loftet for live-rum er nået. Tidligere rum er bevaret.",
              },
              { status: 403 },
            );
          }
          return Response.json({ ok: false, error: "bad-request" }, { status: 400 });
        }
      },
    },
  },
});
