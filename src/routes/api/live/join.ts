import { createFileRoute } from "@tanstack/react-router";
import { joinHttpRoom } from "../../../server/live-http.server";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/live/join")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const ip = clientIpFromRequest(request);
        // Allow multiple full classrooms (35+ students each) behind one school NAT IP
        const rl = checkRateLimit("live.join", ip, { max: 180, windowMs: 60_000 });
        if (!rl.allowed) return rateLimitResponse(rl);

        const body = (await request.json()) as { code?: string; name?: string; studentId?: string };
        const result = await joinHttpRoom(String(body.code ?? "").toUpperCase(), String(body.name ?? ""), body.studentId);
        if (!result.ok && result.error === "missing") {
          const missRl = checkRateLimit("live.join.missing", ip, { max: 20, windowMs: 60_000 });
          if (!missRl.allowed) return rateLimitResponse(missRl);
        }
        return Response.json(result, { status: result.ok ? 200 : 400 });
      },
    },
  },
});
