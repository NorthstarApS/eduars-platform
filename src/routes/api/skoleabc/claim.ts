import { createFileRoute } from "@tanstack/react-router";
import { requireUser } from "../../../server/session.server";
import { claimGrant } from "../../../server/skoleabc.server";
import { checkRateLimit, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/skoleabc/claim")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        try {
          const { user } = await requireUser();
          const rl = checkRateLimit("skoleabc.claim", user.id, { max: 20, windowMs: 60_000 });
          if (!rl.allowed) return rateLimitResponse(rl);
          const body = (await request.json()) as { claimToken?: string };
          const result = await claimGrant(user.id, String(body.claimToken ?? ""));
          return Response.json(result, { status: result.ok ? 200 : 400 });
        } catch (error) {
          const message = error instanceof Error ? error.message : "unauthenticated";
          if (message === "unauthenticated") return Response.json({ ok: false, error: "unauthenticated" }, { status: 401 });
          return Response.json({ ok: false, error: "claim-failed" }, { status: 500 });
        }
      },
    },
  },
});
