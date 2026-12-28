import { createFileRoute } from "@tanstack/react-router";
import { auth } from "../../../server/auth.server";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => auth.handler(request),
      POST: async ({ request }: { request: Request }) => {
        const rl = checkRateLimit("auth.post", clientIpFromRequest(request), { max: 30, windowMs: 60_000 });
        if (!rl.allowed) return rateLimitResponse(rl);
        return auth.handler(request);
      },
    },
  },
});
