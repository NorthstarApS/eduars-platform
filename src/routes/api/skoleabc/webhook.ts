import { createFileRoute } from "@tanstack/react-router";
import { trustedClientIp } from "../../../server/auth-guard.server";
import { handleSkoleAbcEvent, parseSkoleAbcEvent, verifySignature } from "../../../server/skoleabc.server";
import { checkRateLimit, rateLimitResponse } from "../../../server/rate-limit.server";

const MAX_BODY_BYTES = 64 * 1024;

export const Route = createFileRoute("/api/skoleabc/webhook")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        // Only limits known clients. A shared bucket would let a stranger block signed refunds.
        const ip = trustedClientIp(request);
        const rl = ip ? checkRateLimit("skoleabc.webhook", ip, { max: 60, windowMs: 60_000 }) : null;
        if (rl && !rl.allowed) return rateLimitResponse(rl);
        if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
          return Response.json({ ok: false, error: "too-large" }, { status: 413 });
        }
        const raw = await request.text();
        const timestamp = request.headers.get("x-eduars-timestamp") ?? "";
        const signature = request.headers.get("x-eduars-signature") ?? "";
        if (!verifySignature(raw, timestamp, signature)) {
          return Response.json({ ok: false, error: "invalid-signature" }, { status: 401 });
        }
        const event = parseSkoleAbcEvent(raw);
        if (!event) return Response.json({ ok: false, error: "invalid-event" }, { status: 400 });
        return Response.json(await handleSkoleAbcEvent(event));
      },
    },
  },
});
