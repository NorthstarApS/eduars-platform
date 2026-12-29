import { createFileRoute } from "@tanstack/react-router";
import { joinHttpRoom } from "../../../server/live-http.server";
import { checkRateLimit, clientIpFromRequest, rateLimitResponse } from "../../../server/rate-limit.server";

export const Route = createFileRoute("/api/live/join")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const ip = clientIpFromRequest(request);
        const body = (await request.json()) as { code?: string; name?: string; studentId?: string };
        const code = String(body.code ?? "").toUpperCase();
        // One classroom behind a school NAT must be able to join, and many classes may share that IP.
        const roomRl = checkRateLimit("live.join.room", `${ip}:${code || "_"}`, { max: 120, windowMs: 60_000 });
        if (!roomRl.allowed) return rateLimitResponse(roomRl);
        const ipRl = checkRateLimit("live.join", ip, { max: 2500, windowMs: 60_000 });
        if (!ipRl.allowed) return rateLimitResponse(ipRl);

        const result = await joinHttpRoom(code, String(body.name ?? ""), body.studentId);
        if (!result.ok && result.error === "missing") {
          const missRl = checkRateLimit("live.join.missing", ip, { max: 20, windowMs: 60_000 });
          if (!missRl.allowed) return rateLimitResponse(missRl);
        }
        return Response.json(result, { status: result.ok ? 200 : 400 });
      },
    },
  },
});
