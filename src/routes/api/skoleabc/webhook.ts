import { createFileRoute } from "@tanstack/react-router";
import { handleSkoleAbcEvent, verifySignature, type SkoleAbcEvent } from "../../../server/skoleabc.server";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/skoleabc/webhook")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const rl = checkRateLimit("skoleabc.webhook", clientIpFromRequest(request), { max: 60, windowMs: 60_000 });
        if (!rl.allowed) return rateLimitResponse(rl);
        const raw = await request.text();
        const timestamp = request.headers.get("x-eduars-timestamp") ?? "";
        const signature = request.headers.get("x-eduars-signature") ?? "";
        if (!verifySignature(raw, timestamp, signature)) {
          return Response.json({ ok: false, error: "invalid-signature" }, { status: 401 });
        }
        const event = JSON.parse(raw) as SkoleAbcEvent;
        const result = await handleSkoleAbcEvent(event);
        return Response.json(result);
      },
    },
  },
});
