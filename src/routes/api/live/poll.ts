import { createFileRoute } from "@tanstack/react-router";
import { pollHttpRoom } from "../../../server/live-http.server";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/live/poll")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const rl = checkRateLimit("live.poll", clientIpFromRequest(request), { max: 240, windowMs: 60_000 });
        if (!rl.allowed) return rateLimitResponse(rl);
        const url = new URL(request.url);
        const result = await pollHttpRoom(String(url.searchParams.get("code") ?? "").toUpperCase());
        return Response.json(result, { status: result.ok ? 200 : 404 });
      },
    },
  },
});
