import { createFileRoute } from "@tanstack/react-router";
import { requireUser } from "../../../server/session.server";
import { claimResponse } from "../../../server/skoleabc.server";

export const Route = createFileRoute("/api/skoleabc/claim")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        try {
          const { user } = await requireUser();
          return await claimResponse(user.id, request);
        } catch (error) {
          const message = error instanceof Error ? error.message : "unauthenticated";
          if (message === "unauthenticated") return Response.json({ ok: false, error: "unauthenticated" }, { status: 401 });
          console.error(`[skoleabc] claim failed: ${message}`);
          return Response.json({ ok: false, error: "claim-failed" }, { status: 500 });
        }
      },
    },
  },
});
